import { Queue } from 'bullmq';
import { redisConnection } from '../configs/redis.js';

export const emailQueue = new Queue('email-queue', {
    connection: redisConnection,

    defaultJobOptions: {
        attempts: 3,

        backoff: {
            type: 'exponential',
            delay: 2000
        },

        removeOnComplete: {
            age: 24 * 3600,
            count: 1000
        },

        removeOnFail: {
            age: 7 * 24 * 3600
        }
    }
});