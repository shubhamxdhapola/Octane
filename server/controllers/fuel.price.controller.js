import FuelPrice from "../models/fuel.price.model.js";
import getCurrentFuelPrices from "../utils/getCurrentFuelPrices.js";
import { deleteCache, getCache, setCache } from "../utils/cache.js";

export const getCurrentPrices = async (req, res) => {
    try {
        const petrolPumpId = req.user.petrolPumpId;
        const prices = await getCurrentFuelPrices(petrolPumpId);
        return res.status(200).json(prices);
    } catch (error) {
        console.log("Error in getCurrentPrice controller : ", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

export const createPrice = async (req, res) => {
    try {
        const petrolPumpId = req.user.petrolPumpId;
        const { price, fuelType, effectiveFrom } = req.body;

        const latestPrice = await FuelPrice.findOne({ petrolPumpId, fuelType }).sort({ effectiveFrom: -1 });
        if (latestPrice && latestPrice.price === price) {
            return res.status(409).json({ message: `${fuelType} price is already Rs ${price}` });
        }

        const fuelPrice = await FuelPrice.create({
            petrolPumpId,
            price,
            fuelType,
            ...(effectiveFrom ? { effectiveFrom } : {})
        });
        const pumpId = petrolPumpId?._id || petrolPumpId;
        await deleteCache([
            `cache:pump:${pumpId}:fuel-prices:current`,
            ...["ALL", "PETROL", "DIESEL", "PREMIUM"].map(
                (type) => `cache:pump:${pumpId}:fuel-prices:history:${type}`
            ),
        ]);
        return res.status(201).json({ fuelPrice, message: `${fuelType} price updated successfully` });
    } catch (error) {
        console.log("Error in createPrice controller : ", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};

export const getPriceHistory = async (req, res) => {
    try {
        const petrolPumpId = req.user.petrolPumpId;
        let { fuelType } = req.query;
        if (fuelType) fuelType = fuelType.toUpperCase();

        if (fuelType && fuelType !== 'PETROL' && fuelType !== 'DIESEL' && fuelType !== 'PREMIUM') {
            return res.status(400).json({ message: "Invalid fuel type" });
        }

        const pumpId = petrolPumpId?._id || petrolPumpId;
        const cacheKey = `cache:pump:${pumpId}:fuel-prices:history:${fuelType || 'ALL'}`;
        const cachedData = await getCache(cacheKey);
        if (cachedData) {
            return res.status(200).json(cachedData);
        }

        const filter = { petrolPumpId };
        if (fuelType) filter.fuelType = fuelType;

        const priceHistory = await FuelPrice.find(filter).sort({ effectiveFrom: -1 });
        const responseData = { priceHistory };
        await setCache(cacheKey, responseData, 300);

        return res.status(200).json(responseData);
    } catch (error) {
        console.log("Error in getPriceHistory controller:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
};



