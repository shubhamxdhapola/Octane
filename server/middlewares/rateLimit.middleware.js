import { redisConnection } from "../configs/redis.js";

export const rateLimiter = ({ windowSeconds = 60, limit = 100, prefix = "api" } = {}) => {
    return async (req, res, next) => {
        if (redisConnection.status !== "ready") return next();

        try {
            const id = req.user?._id?.toString() || req.ip;
            const key = `rate_limit:${prefix}:${id}`;

            const count = await redisConnection.incr(key);
            if (count === 1) {
                await redisConnection.expire(key, windowSeconds);
            }

            if (count > limit) {
                return res.status(429).json({
                    message: "Too many requests, please try again later",
                });
            }

            return next();
        } catch (error) {
            return next();
        }
    };
};
