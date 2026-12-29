/**
 * Shared helpers for the homepage doctor search.
 * Keeping this logic in one file makes it easy to see how URL params
 * become API query params.
 */

export type RawSearchParams = Record<string, string | string[] | undefined>;

export type DoctorSort =
  | "rating_desc"
  | "fee_asc"
  | "fee_desc"
  | "experience_desc"
  | "name_asc";

export const DOCTOR_SORTS: DoctorSort[] = [
  "rating_desc",
  "fee_asc",
  "fee_desc",
  "experience_desc",
  "name_asc",
];

export const SORT_OPTIONS: { value: DoctorSort; label: string }[] = [
  { value: "rating_desc", label: "Top rated" },
  { value: "fee_asc", label: "Lowest fee" },
  { value: "fee_desc", label: "Highest fee" },
  { value: "experience_desc", label: "Most experienced" },
  { value: "name_asc", label: "Name (A-Z)" },
];

export const DEPARTMENT_NAMES = [
  "Cardiology",
  "Neurology",
  "Pediatrics",
  "Dermatology",
  "Orthopedics",
  "General Medicine",
] as const;

export interface HomeDoctorFilters {
  search: string;
  department: string;
  location: string;
  minFee: string;
  maxFee: string;
  sort: DoctorSort;
}

export const DEFAULT_HOME_FILTERS: HomeDoctorFilters = {
  search: "",
  department: "",
  location: "",
  minFee: "",
  maxFee: "",
  sort: "rating_desc",
};

export interface PublicDoctor {
  id: string;
  name: string;
  image: string | null;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  experience: number;
  bio: string | null;
  rating: number;
  department: { id: string; name: string } | null;
}

interface DoctorsApiResponse {
  success: boolean;
  data?: {
    doctors: PublicDoctor[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      skip: number;
    };
  };
  message?: string;
}

export interface HomeDoctorsResult {
  doctors: PublicDoctor[];
  total: number;
  error: string | null;
}

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL;

if (!rawApiUrl) {
  throw new Error("NEXT_PUBLIC_API_URL must be set in environment variables");
}

const API_URL = rawApiUrl.replace(/\/$/, "");

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

/**
 * Reads the homepage URL query string into a clean filters object.
 * Example: /?search=heart&department=Cardiology&sort=fee_asc
 */
export function readHomeFilters(raw: RawSearchParams): HomeDoctorFilters {
  const sortValue = firstValue(raw.sort);
  const sort = DOCTOR_SORTS.includes(sortValue as DoctorSort)
    ? (sortValue as DoctorSort)
    : DEFAULT_HOME_FILTERS.sort;

  return {
    search: firstValue(raw.search).trim().slice(0, 100),
    department: firstValue(raw.department).trim().slice(0, 100),
    location: firstValue(raw.location).trim().slice(0, 100),
    minFee: firstValue(raw.minFee).trim().slice(0, 10),
    maxFee: firstValue(raw.maxFee).trim().slice(0, 10),
    sort,
  };
}

export function hasActiveFilters(filters: HomeDoctorFilters): boolean {
  return (
    filters.search !== "" ||
    filters.department !== "" ||
    filters.location !== "" ||
    filters.minFee !== "" ||
    filters.maxFee !== "" ||
    filters.sort !== DEFAULT_HOME_FILTERS.sort
  );
}

/**
 * Converts homepage filters into the query params accepted by
 * Express GET /api/doctors. The homepage calls the search box "search",
 * while the backend API calls that filter "name".
 */
export function buildDoctorsApiQuery(filters: HomeDoctorFilters): string {
  const query = new URLSearchParams();
  query.set("limit", "6");
  query.set("skip", "0");
  query.set("sort", filters.sort);

  if (filters.search) query.set("name", filters.search);
  if (filters.department) query.set("department", filters.department);
  if (filters.location) query.set("location", filters.location);
  if (filters.minFee) query.set("minFee", filters.minFee);
  if (filters.maxFee) query.set("maxFee", filters.maxFee);

  return query.toString();
}

export async function fetchHomeDoctors(
  filters: HomeDoctorFilters,
): Promise<HomeDoctorsResult> {
  const url = `${API_URL}/api/doctors?${buildDoctorsApiQuery(filters)}`;

  try {
    const response = await fetch(url, { cache: "no-store" });
    const body = (await response.json()) as DoctorsApiResponse;

    if (!response.ok || !body.success || !body.data) {
      return {
        doctors: [],
        total: 0,
        error:
          "We could not load doctors right now. Please try again in a moment.",
      };
    }

    return {
      doctors: body.data.doctors,
      total: body.data.pagination.total,
      error: null,
    };
  } catch {
    return {
      doctors: [],
      total: 0,
      error:
        "We could not reach the CareSync API. Make sure the server is running and try again.",
    };
  }
}
