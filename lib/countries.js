/**
 * Countries offered on the sign-up form: name, ISO code, phone dial code and
 * a short list of main cities. Countries without a city list (or a city not
 * in the list) get a free-text "city" box instead.
 *
 * Plain data only, so it can be imported by both client components and
 * server code (validators).
 */

/** @typedef {{ code: string, name: string, dial: string, cities?: string[] }} Country */

/** @type {readonly Country[]} */
export const COUNTRIES = Object.freeze([
  {
    code: "PK",
    name: "Pakistan",
    dial: "92",
    cities: [
      "Bahawalpur", "Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar",
      "Quetta", "Sialkot", "Gujranwala", "Hyderabad", "Sargodha", "Sukkur", "Rahim Yar Khan",
      "Bahawalnagar", "Sahiwal", "Okara", "Gujrat", "Sheikhupura", "Jhang", "Dera Ghazi Khan",
      "Abbottabad", "Mardan", "Larkana", "Kasur", "Mirpur (AJK)", "Muzaffarabad",
    ],
  },
  { code: "AE", name: "United Arab Emirates", dial: "971", cities: ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Al Ain"] },
  { code: "SA", name: "Saudi Arabia", dial: "966", cities: ["Riyadh", "Jeddah", "Makkah", "Madinah", "Dammam", "Khobar", "Taif"] },
  { code: "QA", name: "Qatar", dial: "974", cities: ["Doha", "Al Rayyan", "Al Wakrah", "Al Khor"] },
  { code: "OM", name: "Oman", dial: "968", cities: ["Muscat", "Salalah", "Sohar", "Nizwa"] },
  { code: "KW", name: "Kuwait", dial: "965", cities: ["Kuwait City", "Hawalli", "Salmiya", "Jahra"] },
  { code: "BH", name: "Bahrain", dial: "973", cities: ["Manama", "Muharraq", "Riffa"] },
  { code: "GB", name: "United Kingdom", dial: "44", cities: ["London", "Birmingham", "Manchester", "Bradford", "Leeds", "Glasgow", "Liverpool", "Leicester"] },
  { code: "US", name: "United States", dial: "1", cities: ["New York", "Los Angeles", "Chicago", "Houston", "Dallas", "San Francisco", "Miami", "Atlanta"] },
  { code: "CA", name: "Canada", dial: "1", cities: ["Toronto", "Mississauga", "Vancouver", "Montreal", "Calgary", "Ottawa", "Edmonton"] },
  { code: "AU", name: "Australia", dial: "61", cities: ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide"] },
  { code: "DE", name: "Germany", dial: "49", cities: ["Berlin", "Hamburg", "Munich", "Frankfurt", "Cologne"] },
  { code: "FR", name: "France", dial: "33", cities: ["Paris", "Lyon", "Marseille", "Toulouse"] },
  { code: "IT", name: "Italy", dial: "39", cities: ["Rome", "Milan", "Naples", "Turin", "Brescia"] },
  { code: "ES", name: "Spain", dial: "34", cities: ["Madrid", "Barcelona", "Valencia", "Seville"] },
  { code: "NL", name: "Netherlands", dial: "31", cities: ["Amsterdam", "Rotterdam", "The Hague", "Utrecht"] },
  { code: "MY", name: "Malaysia", dial: "60", cities: ["Kuala Lumpur", "Penang", "Johor Bahru"] },
  { code: "TR", name: "Turkey", dial: "90", cities: ["Istanbul", "Ankara", "Izmir"] },
  { code: "CN", name: "China", dial: "86", cities: ["Guangzhou", "Shenzhen", "Yiwu", "Shanghai", "Beijing"] },
  { code: "OTHER", name: "Other country", dial: "" },
]);

/** Name → country, for quick lookups. */
const BY_NAME = new Map(COUNTRIES.map((c) => [c.name, c]));

/**
 * @param {string} name
 * @returns {Country|undefined}
 */
export function findCountry(name) {
  return BY_NAME.get(name);
}

/** Phone codes for the code picker: one entry per distinct dial code. */
export const DIAL_CODES = Object.freeze(
  COUNTRIES.filter((c, i) => c.dial && COUNTRIES.findIndex((o) => o.dial === c.dial) === i).map((c) => ({
    dial: c.dial,
    label: `${c.code === "US" ? "US/CA" : c.code} +${c.dial}`,
  }))
);

/** Default country on the form. */
export const DEFAULT_COUNTRY = "Pakistan";
