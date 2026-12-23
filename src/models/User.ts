import { Schema, model, models } from "mongoose";

const userSchema = new Schema({}, { strict: false, collection: "user" });
export const User = models.User || model("User", userSchema);