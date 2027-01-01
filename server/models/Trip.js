import mongoose from "mongoose";

const itineraryDaySchema = new mongoose.Schema({
  day: Number,
  title: String,
  activities: [String],
  estimatedCost: { type: Number, default: 0 },
}, { _id: false });

const routeSchema = new mongoose.Schema({
  mode: String,
  summary: String,
  distance: String,
  duration: String,
  estimatedCost: Number,
  steps: [String],
  selected: Boolean,
  estimated: Boolean,
  verified: { type: Boolean, default: false },
}, { _id: false });

const placeSchema = new mongoose.Schema({
  name: String,
  address: String,
  location: { lat: Number, lng: Number },
  priceHint: String,
  priceVerified: { type: Boolean, default: false },
  rating: Number,
  type: String,
  website: String,
  source: { type: String, default: "api" }, // api | ai-estimate | unavailable
}, { _id: false });

const estimateSchema = new mongoose.Schema({
  travel: Number,
  stay: Number,
  food: Number,
  activities: Number,
  local: Number,
  total: Number,
  currency: { type: String, default: "INR" },
  notes: String,
}, { _id: false });

const tripSchema = new mongoose.Schema(
  {
    userId: { type: String, default: "anonymous" },
    request: {
      origin: String,
      destination: String,
      intermediateDestinations: [String],
      departureDate: Date,
      returnDate: Date,
      days: Number,
      travellers: Number,
      adults: Number,
      children: Number,
      totalBudget: Number,
      budgetPerPerson: Number,
      accommodationBudget: Number,
      foodBudget: Number,
      transportationBudget: Number,
      activitiesBudget: Number,
      transportationPreference: String,
      preferences: [String],
      accommodation: String,
      foodPreference: String,
    },
    originCoords: { lat: Number, lng: Number, label: String },
    destinationCoords: { lat: Number, lng: Number, label: String },
    summary: String,
    routes: [routeSchema],
    journeyGuide: mongoose.Mixed,
    transportHubs: mongoose.Mixed,
    hotels: [placeSchema],
    restaurants: [placeSchema],
    attractions: [placeSchema],
    itinerary: [itineraryDaySchema],
    estimate: estimateSchema,
    weather: mongoose.Mixed,
    warnings: [String],
    aiUsed: { type: Boolean, default: false },
    aiModel: String,
  },
  { timestamps: true }
);

tripSchema.index({ userId: 1, createdAt: -1 });
tripSchema.index({ updatedAt: -1 });

export const Trip = mongoose.model("Trip", tripSchema);
