import FuelPrice from "../models/fuel.price.model.js";

const getCurrentFuelPrices = async (petrolPumpId, session = null) => {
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

    return { PETROL: petrol, DIESEL: diesel, PREMIUM: premium };
};

export default getCurrentFuelPrices