import { redisConnection } from "../configs/redis.js";

export const getCache = async (key) => {
    if (redisConnection.status !== "ready") return null;
    try {
        const data = await redisConnection.get(key);
        return data ? JSON.parse(data) : null;
    } catch (error) {
        console.warn(`Redis GET failed for "${key}":`, error.message);
        return null;
    }
};

export const setCache = async (key, data, ttl = 120) => {
    if (redisConnection.status !== "ready") return;
    try {
        await redisConnection.set(key, JSON.stringify(data), "EX", ttl);
    } catch (error) {
        console.warn(`Redis SET failed for "${key}":`, error.message);
    }
};

export const deleteCache = async (keys) => {
    if (redisConnection.status !== "ready") return;
    const list = Array.isArray(keys) ? keys : [keys];
    if (list.length === 0) return;
    try {
        await redisConnection.del(...list);
    } catch (error) {
        console.warn("Redis DEL failed:", error.message);
    }
};
