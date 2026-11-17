export const DOC_TYPES = [
  {
    id: "aadhaar",
    label: "Aadhaar",
    numberLabel: "Aadhaar number",
    numberHint: "12 digits",
    fields: [{ key: "gender", label: "Gender", placeholder: "As printed" }],
  },
  {
    id: "pan",
    label: "PAN",
    numberLabel: "PAN",
    numberHint: "Five letters, four digits, one letter",
    fields: [{ key: "fatherName", label: "Father's name", placeholder: "As printed" }],
  },
  {
    id: "passport",
    label: "Passport",
    numberLabel: "Passport number",
    numberHint: "",
    fields: [
      { key: "nationality", label: "Nationality", placeholder: "Indian" },
      { key: "placeOfIssue", label: "Place of issue", placeholder: "City" },
    ],
  },
  {
    id: "dl",
    label: "Driving licence",
    numberLabel: "Licence number",
    numberHint: "",
    fields: [
      { key: "vehicleClasses", label: "Vehicle classes", placeholder: "LMV, MCWG" },
      { key: "rto", label: "Issuing RTO", placeholder: "RTO" },
    ],
  },
  {
    id: "voter",
    label: "Voter ID",
    numberLabel: "EPIC number",
    numberHint: "",
    fields: [{ key: "constituency", label: "Constituency", placeholder: "" }],
  },
  {
    id: "ration",
    label: "Ration card",
    numberLabel: "Card number",
    numberHint: "",
    fields: [{ key: "cardType", label: "Card type", placeholder: "PHH, AAY, or other" }],
  },
  {
    id: "insurance",
    label: "Insurance",
    numberLabel: "Policy number",
    numberHint: "",
    fields: [
      { key: "insurer", label: "Insurer", placeholder: "" },
      { key: "memberId", label: "Member ID", placeholder: "" },
      { key: "cover", label: "Cover", placeholder: "Sum insured" },
    ],
  },
  {
    id: "vehicle",
    label: "Vehicle",
    numberLabel: "Registration number",
    numberHint: "",
    fields: [
      { key: "model", label: "Model", placeholder: "" },
      { key: "engineNo", label: "Engine number", placeholder: "" },
    ],
  },
  {
    id: "bank",
    label: "Bank",
    numberLabel: "Account number",
    numberHint: "Stored sealed, shown masked until you reveal it",
    fields: [
      { key: "bankName", label: "Bank", placeholder: "" },
      { key: "ifsc", label: "IFSC", placeholder: "" },
      { key: "branch", label: "Branch", placeholder: "" },
      { key: "upi", label: "UPI", placeholder: "name@bank" },
    ],
  },
  {
    id: "education",
    label: "Education",
    numberLabel: "Certificate or roll number",
    numberHint: "",
    fields: [
      { key: "institute", label: "Institute", placeholder: "" },
      { key: "year", label: "Year", placeholder: "" },
    ],
  },
  {
    id: "other",
    label: "Other",
    numberLabel: "Number",
    numberHint: "",
    fields: [{ key: "detail", label: "Detail", placeholder: "Anything else you need at the counter" }],
  },
] as const;

export type DocTypeId = (typeof DOC_TYPES)[number]["id"];

export const ADDRESS_LABELS = ["Home", "Work", "Permanent", "Other"] as const;

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-", "Unknown"] as const;

export const LOCK_MINUTES = [1, 5, 15, 30] as const;

export function docType(id: string) {
  return DOC_TYPES.find((type) => type.id === id) ?? DOC_TYPES[DOC_TYPES.length - 1];
}

export function isDocType(id: string): id is DocTypeId {
  return DOC_TYPES.some((type) => type.id === id);
}
