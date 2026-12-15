export interface CanadianProvince {
  code: string;
  name: string;
  type: "Province" | "Territory";
  aliases: string[];
  majorCities: string[];
}

export const CANADIAN_PROVINCES: CanadianProvince[] = [
  {
    code: "ON",
    name: "Ontario",
    type: "Province",
    aliases: ["ontario", "on"],
    majorCities: [
      "Toronto", "Ottawa", "Waterloo", "Mississauga", "Brampton", "Kitchener",
      "Hamilton", "London", "Markham", "Vaughan", "Oakville", "Burlington",
      "Kanata", "Guelph", "Windsor", "Kingston", "Oshawa", "Barrie", "St. Catharines",
      "Cambridge", "Richmond Hill", "Sudbury", "Thunder Bay"
    ],
  },
  {
    code: "BC",
    name: "British Columbia",
    type: "Province",
    aliases: ["british columbia", "bc", "b.c.", "colombie-britannique"],
    majorCities: [
      "Vancouver", "Victoria", "Burnaby", "Surrey", "Richmond", "Kelowna",
      "Coquitlam", "North Vancouver", "Langley", "Abbotsford", "Nanaimo", "Kamloops",
      "Prince George"
    ],
  },
  {
    code: "AB",
    name: "Alberta",
    type: "Province",
    aliases: ["alberta", "ab"],
    majorCities: [
      "Calgary", "Edmonton", "Red Deer", "Lethbridge", "St. Albert",
      "Airdrie", "Medicine Hat", "Grande Prairie", "Fort McMurray", "Banff"
    ],
  },
  {
    code: "QC",
    name: "Quebec",
    type: "Province",
    aliases: ["quebec", "québec", "qc", "pq"],
    majorCities: [
      "Montreal", "Montréal", "Quebec City", "Québec", "Laval", "Gatineau",
      "Longueuil", "Sherbrooke", "Saguenay", "Lévis", "Trois-Rivières", "Terrebonne"
    ],
  },
  {
    code: "MB",
    name: "Manitoba",
    type: "Province",
    aliases: ["manitoba", "mb"],
    majorCities: ["Winnipeg", "Brandon", "Steinbach", "Thompson", "Portage la Prairie"],
  },
  {
    code: "SK",
    name: "Saskatchewan",
    type: "Province",
    aliases: ["saskatchewan", "sk"],
    majorCities: ["Saskatoon", "Regina", "Prince Albert", "Moose Jaw", "Swift Current"],
  },
  {
    code: "NS",
    name: "Nova Scotia",
    type: "Province",
    aliases: ["nova scotia", "ns", "nouvelle-écosse"],
    majorCities: ["Halifax", "Dartmouth", "Sydney", "Truro", "Wolfville", "New Glasgow"],
  },
  {
    code: "NB",
    name: "New Brunswick",
    type: "Province",
    aliases: ["new brunswick", "nb", "nouveau-brunswick"],
    majorCities: ["Moncton", "Fredericton", "Saint John", "Dieppe", "Miramichi", "Bathurst"],
  },
  {
    code: "NL",
    name: "Newfoundland and Labrador",
    type: "Province",
    aliases: ["newfoundland and labrador", "newfoundland", "nl", "nfld"],
    majorCities: ["St. John's", "St. Johns", "Mount Pearl", "Corner Brook", "Gander"],
  },
  {
    code: "PE",
    name: "Prince Edward Island",
    type: "Province",
    aliases: ["prince edward island", "pei", "pe", "p.e.i."],
    majorCities: ["Charlottetown", "Summerside", "Stratford", "Cornwall"],
  },
  {
    code: "YT",
    name: "Yukon",
    type: "Territory",
    aliases: ["yukon", "yt"],
    majorCities: ["Whitehorse", "Dawson City", "Watson Lake"],
  },
  {
    code: "NT",
    name: "Northwest Territories",
    type: "Territory",
    aliases: ["northwest territories", "nt", "nwt"],
    majorCities: ["Yellowknife", "Hay River", "Inuvik", "Fort Smith"],
  },
  {
    code: "NU",
    name: "Nunavut",
    type: "Territory",
    aliases: ["nunavut", "nu"],
    majorCities: ["Iqaluit", "Rankin Inlet", "Arviat", "Cambridge Bay"],
  },
];

export interface ParsedCanadianLocation {
  isCanada: boolean;
  city: string | null;
  provinceCode: string | null;
  provinceName: string | null;
  isRemoteCanada: boolean;
  remoteScope: string | null;
  normalizedLabel: string;
}

const CITY_LOOKUP = new Map<string, { city: string; province: CanadianProvince }>();
for (const prov of CANADIAN_PROVINCES) {
  for (const city of prov.majorCities) {
    const clean = normalizeAccents(city).toLowerCase();
    const displayCity = city === "Montréal" ? "Montreal" : city === "Québec" ? "Quebec City" : city;
    if (!CITY_LOOKUP.has(clean)) {
      CITY_LOOKUP.set(clean, { city: displayCity, province: prov });
    }
  }
}

// Disambiguate London ON vs London UK
const NON_CANADA_INDICATORS = [
  /\bunited states\b/i, /\busa\b/i, /\bu\.s\.a?\b/i, /\bsan francisco\b/i,
  /\bnew york\b/i, /\bseattle\b/i, /\baustin\b/i, /\bboston\b/i, /\bchicago\b/i,
  /\bunited kingdom\b/i, /\blondon,\s*(?:uk|england|gb)\b/i, /\blondon\s*\(uk\)/i,
  /\bberlin\b/i, /\bgermany\b/i, /\bfrance\b/i, /\bparis\b/i, /\bindia\b/i,
  /\baustralia\b/i, /\bsydney\b/i, /\bmelbourne\b/i, /\bsingapore\b/i,
  /\bemea\b/i, /\bapac\b/i, /\beurope only\b/i, /\bus only\b/i, /\bus-only\b/i,
  /\bremote\s*[-–]\s*us\b/i, /\bremote,\s*(?:us|usa|uk|eu)\b/i,
  /,\s*(?:ca|ny|tx|wa|ma|il|fl|ga|nc|va|co|az|pa|nj)\b/i // Note: ", CA" could be California if city is SF/LA/San Diego!
];

const CALIFORNIA_CITIES = /\b(san francisco|los angeles|san diego|san jose|palo alto|mountain view|sunnyvale|santa clara|oakland|sacramento|irvine|menlo park|cupertino|redwood city|california)\b/i;

export function normalizeAccents(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Validates and normalizes a raw location string against Canadian provinces, territories,
 * cities, and explicit Canada-eligible remote patterns.
 * Returns null if the job is not eligible in Canada.
 */
export function parseCanadianLocation(
  rawLocation: string,
  options?: { isRemoteFlag?: boolean; secondaryLocations?: string[]; allowNorthAmericaRemote?: boolean }
): ParsedCanadianLocation | null {
  const combinedParts = [rawLocation || "", ...(options?.secondaryLocations || [])].filter(Boolean);
  const combined = combinedParts.join(" | ").trim();
  const normalized = normalizeAccents(combined);
  const lower = normalized.toLowerCase();

  if (!combined && !options?.isRemoteFlag) return null;

  // Reject California false positives where "CA" means California
  if (CALIFORNIA_CITIES.test(normalized) && !/\bcanada\b/i.test(normalized)) {
    return null;
  }

  // Check if explicit Canada mention or Canadian province/city match exists in raw or secondary locations
  const hasExplicitCanada = /\bcanada\b|\bcanadian\b|\bcanada-wide\b|\bremote\s*-?\s*canada\b/i.test(normalized);

  // Check Canadian city first (watching out for London UK)
  let matchedCity: string | null = null;
  let matchedProvince: CanadianProvince | null = null;

  for (const [cityKey, entry] of Array.from(CITY_LOOKUP.entries())) {
    // Avoid matching "london" unless Ontario/ON/Canada is present
    if (cityKey === "london" && !/\b(ontario|on|canada)\b/i.test(normalized)) {
      continue;
    }
    // Avoid matching "victoria" against Victoria, Australia
    if (cityKey === "victoria" && /\b(australia|au|hong kong|uk)\b/i.test(normalized)) {
      continue;
    }
    const re = new RegExp(`\\b${cityKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (re.test(normalized)) {
      matchedCity = entry.city;
      matchedProvince = entry.province;
      break;
    }
  }

  // Check Canadian province/territory name or code
  if (!matchedProvince) {
    for (const prov of CANADIAN_PROVINCES) {
      // Check full name
      const nameRe = new RegExp(`\\b${normalizeAccents(prov.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (nameRe.test(normalized)) {
        matchedProvince = prov;
        break;
      }
      // Check 2-letter code in safe contexts like "Toronto, ON", "(AB)", "ON, Canada", ", BC"
      const codeRe = new RegExp(`(?:,|\\(|\\s)${prov.code}(?:\\)|,|\\s|$)`, "i");
      if (codeRe.test(combined) && (hasExplicitCanada || /\([A-Z]{2}\)/.test(combined) || prov.code !== "ON")) {
        // Note: "on" lowercase can match English preposition "on"; require uppercase code or explicit parentheses
        const strictCodeRe = new RegExp(`(?:,|\\(|\\b)${prov.code}(?:\\)|,|\\b)`);
        if (strictCodeRe.test(combined)) {
          matchedProvince = prov;
          break;
        }
      }
    }
  }

  // Check remote eligibility in Canada
  const mentionsRemote = Boolean(options?.isRemoteFlag) || /\bremote\b|\bwork from home\b|\bdistributed\b|\banywhere\b|\bvirtual\b/i.test(lower);
  const explicitlyWorldwideOrNa =
    /\banywhere\b|\bworldwide\b|\bglobal\b|\bnorth america\b|\bamericas\b|\bremote\s*\(?(?:ca|canada)\)?/i.test(lower);

  const isNonCanadaOnly =
    NON_CANADA_INDICATORS.some(rx => rx.test(normalized)) &&
    !hasExplicitCanada &&
    !matchedProvince &&
    !matchedCity;

  if (isNonCanadaOnly) {
    return null;
  }

  const isCanada =
    hasExplicitCanada ||
    Boolean(matchedProvince) ||
    Boolean(matchedCity) ||
    (Boolean(options?.allowNorthAmericaRemote) && mentionsRemote && explicitlyWorldwideOrNa);

  if (!isCanada) {
    return null;
  }

  const isRemoteCanada =
    mentionsRemote &&
    (hasExplicitCanada || Boolean(matchedProvince) || explicitlyWorldwideOrNa);

  let remoteScope: string | null = null;
  if (isRemoteCanada) {
    if (matchedProvince) {
      remoteScope = `${matchedProvince.name} Remote`;
    } else if (hasExplicitCanada) {
      remoteScope = "Remote across Canada";
    } else if (/\bnorth america\b|\bamericas\b/i.test(lower)) {
      remoteScope = "North America Remote (Canada Eligible)";
    } else {
      remoteScope = "Canada-Eligible Global Remote";
    }
  }

  const parts: string[] = [];
  if (matchedCity) parts.push(matchedCity);
  if (matchedProvince) parts.push(matchedProvince.code);
  const normalizedLabel =
    parts.length > 0
      ? `${parts.join(", ")}, Canada${isRemoteCanada ? " (Remote)" : ""}`
      : isRemoteCanada
      ? remoteScope || "Remote — Canada"
      : "Canada";

  return {
    isCanada: true,
    city: matchedCity,
    provinceCode: matchedProvince?.code || null,
    provinceName: matchedProvince?.name || null,
    isRemoteCanada,
    remoteScope,
    normalizedLabel,
  };
}

export function getProvinceByCodeOrName(input?: string | null): CanadianProvince | undefined {
  if (!input) return undefined;
  const q = normalizeAccents(input).trim().toLowerCase();
  return CANADIAN_PROVINCES.find(
    p => p.code.toLowerCase() === q || normalizeAccents(p.name).toLowerCase() === q || p.aliases.includes(q)
  );
}
