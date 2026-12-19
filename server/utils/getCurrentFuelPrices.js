import FuelPrice from "../models/fuel.price.model.js";
import { getCache, setCache } from "./cache.js";

const getCurrentFuelPrices = async (petrolPumpId, session = null) => {
    const pumpId = petrolPumpId?._id || petrolPumpId || "global";
    const cacheKey = `cache:pump:${pumpId}:fuel-prices:current`;

    if (!session) {
        const cachedPrices = await getCache(cacheKey);
        if (cachedPrices) {
            return cachedPrices;
        }
    }

    const filter = (fuelType) => {
        const f = { fuelType };
        if (petrolPumpId) f.petrolPumpId = petrolPumpId;
        return f;
    };

    const getLatestPrice = (fuelType) => {
        const query = FuelPrice.findOne(filter(fuelType))
            .sort({ effectiveFrom: -1 })
            .session(session);
        if (session) {
            query.read("primary");
        }
        return query;
    };

    const [petrol, diesel, premium] = await Promise.all([
        getLatestPrice("PETROL"),
        getLatestPrice("DIESEL"),
        getLatestPrice("PREMIUM"),
    ]);

    const prices = { PETROL: petrol, DIESEL: diesel, PREMIUM: premium };

    if (!session) {
        await setCache(cacheKey, prices, 300);
    }

    return prices;
};

export default getCurrentFuelPrices