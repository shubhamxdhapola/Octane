import crypto from "crypto";
import mongoose from "mongoose";
import User from "../models/user.model.js";
import PetrolPump from "../models/petrol.pump.model.js";
import { generateToken } from "../utils/generateToken.js";
import { saveCookie } from "../utils/saveCookie.js";
import { emailQueue } from "../queues/email.queue.js";
import { redisConnection } from "../configs/redis.js";

export const register = async (req, res) => {
    const session = await mongoose.startSession();
    try {
        const {
            ownerName,
            name,
            phone,
            password,
            petrolPumpName,
            pumpName,
            address,
            city,
            state,
            pincode,
            email,
            otp,
        } = req.body;

        const resolvedOwnerName = ownerName || name;
        const resolvedPumpName = petrolPumpName || pumpName;

        const existingUser = await User.findOne({
            $or: [{ phone }, ...(email ? [{ email }] : [])],
        });
        if (existingUser) {
            const message =
                existingUser.phone === phone
                    ? "Phone number is already registered"
                    : "Email is already registered";
            return res.status(409).json({ message });
        }

        const otpKey = `otp:register:${email}`;
        const attemptsKey = `otp:attempts:${email}`;
        const savedOtp = await redisConnection.get(otpKey);
        if (!savedOtp) {
            return res.status(400).json({ message: "OTP expired or not requested" });
        }

        if (savedOtp !== otp) {
            const attempts = await redisConnection.incr(attemptsKey);
            if (attempts === 1) {
                await redisConnection.expire(attemptsKey, 300);
            }
            if (attempts >= 5) {
                await redisConnection.del(otpKey, attemptsKey);
                return res.status(429).json({
                    message: "Maximum incorrect OTP attempts reached. Please request a new OTP",
                });
            }
            return res.status(400).json({
                message: `Invalid OTP. ${5 - attempts} attempt(s) left`,
            });
        }

        session.startTransaction({ readPreference: "primary" });

        // 1. Create owner user with role 'admin'
        const tempPumpId = new mongoose.Types.ObjectId();
        const [newUser] = await User.create(
            [
                {
                    name: resolvedOwnerName,
                    phone,
                    email,
                    password,
                    role: "admin",
                    petrolPumpId: tempPumpId,
                },
            ],
            { session }
        );

        // 2. Create PetrolPump with ownerId
        const [newPump] = await PetrolPump.create(
            [
                {
                    _id: tempPumpId,
                    name: resolvedPumpName,
                    ownerId: newUser._id,
                    address,
                    city,
                    state,
                    pincode,
                    contactPhone: phone,
                    contactEmail: email || undefined,
                },
            ],
            { session }
        );

        await session.commitTransaction();
        await redisConnection.del(
            otpKey,
            attemptsKey,
            `otp:sends:${email}`,
            `otp:cooldown:${email}`
        );

        const token = generateToken(newUser._id, newUser.tokenVersion);
        saveCookie(token, req, res);

        if (email) {
            try {
                await emailQueue.add(
                    "welcome-email",
                    {
                        name: resolvedOwnerName,
                        email,
                        userId: newUser._id.toString(),
                    },
                    {
                        jobId: `welcome-${newUser._id}`,
                    }
                );
            } catch (queueError) {
                console.error("Failed to enqueue welcome email:", queueError.message);
            }
        }

        return res.status(201).json({
            token,
            user: {
                id: newUser._id,
                name: newUser.name,
                phone: newUser.phone,
                email: newUser.email,
                role: newUser.role,
                isActive: newUser.isActive,
                petrolPumpId: newPump._id,
                petrolPump: {
                    id: newPump._id,
                    name: newPump.name,
                    city: newPump.city,
                    state: newPump.state,
                },
                createdAt: newUser.createdAt,
            },
            message: "Petrol pump registered successfully",
        });
    } catch (error) {
        if (session.inTransaction()) {
            await session.abortTransaction();
        }
        if (error?.code === 11000) {
            const field = Object.keys(error.keyPattern || error.keyValue || {})[0];
            const message = field === "email"
                ? "Email is already registered"
                : "Phone number is already registered";
            return res.status(409).json({ message });
        }
        console.log("Error in register controller : ", error);
        return res.status(500).json({ message: "Internal server error" });
    } finally {
        await session.endSession();
    }
};

export const login = async (req, res) => {
    try {
        const { phone, password } = req.body;

        const user = await User.findOne({ phone })
            .select('+password +tokenVersion')
            .populate('petrolPumpId', 'name city state address pincode isActive');

        if (!user) {
            return res.status(400).json({ message: "Invalid credentials" });
        }

        if (!user.isActive) {
            return res.status(403).json({ message: "Your account has been deactivated" });
        }

        const isPasswordCorrect = await user.comparePassword(password);

        if (!isPasswordCorrect) {
            return res.status(400).json({ message: "Invalid credentials" });
        }

        const token = generateToken(user._id, user?.tokenVersion);
        saveCookie(token, req, res);

        const pump = user.petrolPumpId;

        return res.status(200).json({
            token,
            user: {
                id: user?._id,
                name: user?.name,
                phone: user?.phone,
                email: user?.email,
                role: user?.role,
                isActive: user?.isActive,
                petrolPumpId: pump?._id || user.petrolPumpId,
                petrolPump: pump ? {
                    id: pump._id,
                    name: pump.name,
                    city: pump.city,
                    state: pump.state,
                    address: pump.address,
                    pincode: pump.pincode,
                } : null,
                createdAt: user?.createdAt,
            },
            message: "Logged in successfully",
        });

    } catch (error) {
        console.log("Error in login controller : ", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

export const logout = (req, res) => {
    try {
        const isLocalhost = req.headers.host.includes('localhost') || req.headers.host.includes('127.0.0.1');
        res.clearCookie('token', {
            httpOnly: true,
            secure: !isLocalhost,
            sameSite: isLocalhost ? "Lax" : "none",
        });
        res.status(200).json({ message: "Logged out successfully!" });
    } catch (error) {
        console.log("Error in logout controller : ", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

export const getUserInfo = (req, res) => {
    try {
        const user = req.user;
        const pump = req.petrolPump || user.petrolPumpId;

        return res.status(200).json({
            id: user._id,
            _id: user._id,
            name: user.name,
            phone: user.phone,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            petrolPumpId: pump?._id || user.petrolPumpId,
            petrolPump: pump ? {
                id: pump._id,
                name: pump.name,
                city: pump.city,
                state: pump.state,
                address: pump.address,
                pincode: pump.pincode,
            } : null,
            createdAt: user.createdAt,
        });
    } catch (error) {
        console.log("Error in getUserInfo controller : ", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

export const changePassword = async (req, res) => {
    try {

        const { currentPassword, newPassword } = req.body;
        const userId = req.user._id

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: "Invalid user id" });
        }

        const user = await User.findById(userId)
            .select('+password +tokenVersion')

        if (!user) {
            return res.status(404).json({ message: "User not found" })
        }

        const isMatch = await user.comparePassword(currentPassword)
        if (!isMatch) {
            return res.status(400).json({ message: "Current password is incorrect" })
        }

        if (currentPassword === newPassword) {
            return res.status(400).json({ message: "New password must be different" });
        }

        user.password = newPassword
        user.tokenVersion += 1;
        await user.save();

        return res.status(200).json({ message: "Password updated successfully" })

    } catch (error) {
        console.log("Error in changePassword controller : ", error)
        return res.status(500).json({ message: "Internal server error" })
    }
}

export const checkPhoneAvailability = async (req, res) => {
    try {
        const { phone } = req.body;
        const cleanPhone = (phone || "").trim();

        if (!cleanPhone) {
            return res.status(400).json({ message: "Phone number is required" });
        }

        const existingUser = await User.findOne({ phone: cleanPhone });
        if (existingUser) {
            return res.status(409).json({
                available: false,
                message: "Phone number is already registered"
            });
        }

        return res.status(200).json({
            available: true,
            message: "Phone number is available"
        });
    } catch (error) {
        console.error("Error in checkPhoneAvailability controller:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

export const checkEmailAvailability = async (req, res) => {
    try {
        const { email } = req.body;
        const cleanEmail = (email || "").trim().toLowerCase();

        if (!cleanEmail) {
            return res.status(400).json({ message: "Email is required" });
        }

        const existingUser = await User.findOne({ email: cleanEmail });
        if (existingUser) {
            return res.status(409).json({
                available: false,
                message: "Email is already registered"
            });
        }

        return res.status(200).json({
            available: true,
            message: "Email is available"
        });
    } catch (error) {
        console.error("Error in checkEmailAvailability controller:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

export const sendOtp = async (req, res) => {
    try {
        const { email, name } = req.body;

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({ message: "Email is already registered" });
        }

        const cooldownKey = `otp:cooldown:${email}`;
        const cooldownLeft = await redisConnection.ttl(cooldownKey);
        if (cooldownLeft > 0) {
            return res.status(429).json({
                message: `Please wait ${cooldownLeft}s before resending OTP`,
                retryAfter: cooldownLeft,
            });
        }

        const sendsKey = `otp:sends:${email}`;
        const currentSends = Number((await redisConnection.get(sendsKey)) || 0);
        if (currentSends >= 6) {
            return res.status(429).json({
                message: "Maximum OTP resend limit reached. Please try again later",
            });
        }

        const otp = crypto.randomInt(100000, 1000000).toString();
        const totalSends = await redisConnection.incr(sendsKey);
        if (totalSends === 1) {
            await redisConnection.expire(sendsKey, 1800);
        }

        await redisConnection.set(`otp:register:${email}`, otp, "EX", 300);
        await redisConnection.set(cooldownKey, "1", "EX", 120);
        await redisConnection.del(`otp:attempts:${email}`);

        await emailQueue.add("otp-email", {
            email,
            name: name || "User",
            otp,
        });

        return res.status(200).json({
            message: "OTP sent to your email",
            resendAfter: 120,
            resendsLeft: Math.max(0, 6 - totalSends),
        });
    } catch (error) {
        console.error("Error in sendOtp controller:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};
