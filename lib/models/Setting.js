import mongoose from "mongoose";
import { defineModel } from "./define.js";

const { Schema } = mongoose;

/**
 * Small admin-editable settings, one document per key
 * (e.g. "usdPkrRate", "dropshipCategory").
 * @typedef {Object} Setting
 * @property {string} key
 * @property {*} value
 */
const SettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
    value: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

export const Setting = defineModel("Setting", SettingSchema);
export default Setting;
