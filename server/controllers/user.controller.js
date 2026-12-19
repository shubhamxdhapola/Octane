import mongoose from "mongoose"
import User from "../models/user.model.js"
import { deleteCache } from "../utils/cache.js"
import { PERIOD_PRESETS } from "../utils/getDateRange.js"

const invalidateDashboardCache = async (petrolPumpId) => {
    const pumpId = petrolPumpId?._id || petrolPumpId;
    await deleteCache(PERIOD_PRESETS.map((p) => `cache:pump:${pumpId}:dashboard:${p}`));
};

export const createUser = async (req, res) => {
    try {
        const { name, phone, password } = req.body
        const petrolPumpId = req.user.petrolPumpId

        const user = await User.findOne({ phone })
        if (user) {
            return res.status(409).json({ message: "Phone number already exists" })
        }

        const newUser = await User.create({
            name,
            phone,
            password,
            role: 'employee',
            petrolPumpId,
        })

        return res.status(201).json({
            user: {
                id: newUser?._id,
                name: newUser?.name,
                phone: newUser?.phone,
                role: newUser?.role,
                isActive: newUser?.isActive,
                createdAt: newUser?.createdAt
            }, message: "User created successfully"
        })
    } catch (error) {
        console.log("Error in createUser controller : ", error)
        return res.status(500).json({ message: "Internal server error" })
    }
}

export const getUser = async (req, res) => {
    try {
        const userId = req.params.id
        const petrolPumpId = req.user.petrolPumpId

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: "Invalid user id" });
        }

        const user = await User.findOne({ _id: userId, petrolPumpId });
        if (!user) {
            return res.status(404).json({ message: "User not found" })
        }

        return res.status(200).json(user)

    } catch (error) {
        console.log("Error in getUser controller : ", error)
        return res.status(500).json({ message: "Internal server error" })
    }
}

export const getUsers = async (req, res) => {
    try {
        const petrolPumpId = req.user.petrolPumpId
        const users = await User.find({ petrolPumpId, role: 'employee' }).sort({ createdAt: -1 })
        return res.status(200).json(users)
    } catch (error) {
        console.log("Error in getUsers controller : ", error)
        return res.status(500).json({ message: "Internal server error" })
    }
}

export const updateUser = async (req, res) => {
    try {
        const { name, phone, isActive } = req.body
        const userId = req.params.id
        const petrolPumpId = req.user.petrolPumpId

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: "Invalid user id" });
        }

        if (phone) {
            const existingUser = await User.findOne({ phone, _id: { $ne: userId } })
            if (existingUser) {
                return res.status(409).json({ message: "Phone number already exists" })
            }
        }

        const updates = {}
        if (name) updates.name = name
        if (phone) updates.phone = phone
        if (isActive !== undefined) updates.isActive = isActive

        const updatedUser = await User.findOneAndUpdate(
            { _id: userId, petrolPumpId },
            updates,
            { runValidators: true, returnDocument: 'after' }
        )

        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" })
        }

        await invalidateDashboardCache(petrolPumpId);

        return res.status(200).json({ updatedUser, message: "User updated successfully" })
    } catch (error) {
        console.log("Error in updateUser controller : ", error)
        return res.status(500).json({ message: "Internal server error" })
    }
}

export const deleteUser = async (req, res) => {
    try {
        const userId = req.params.id
        const petrolPumpId = req.user.petrolPumpId

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: "Invalid user id" });
        }

        const user = await User.findOneAndDelete({ _id: userId, petrolPumpId })
        if (!user) {
            return res.status(404).json({ message: "User not found" })
        }
        await invalidateDashboardCache(petrolPumpId);
        return res.status(200).json({ message: "User deleted successfully" })
    } catch (error) {
        console.log("Error in deleteUser controller : ", error)
        return res.status(500).json({ message: "Internal server error" })
    }
}
