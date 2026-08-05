export enum Activity {
  Loading = "loading",
  Hauling = "hauling",
  Supporting = "supporting",
  Dewatering = "dewatering",
}

export enum UserRole {
  Admin = "admin",
  Operator = "operator",
}

export enum ReviewStatus {
  Pending = "pending",
  Resolved = "resolved",
  Dismissed = "dismissed",
}

export enum IngestSource {
  ExcelImport = "excel_import",
  Manual = "manual",
  ApiFms = "api_fms",
}

export enum BatchStatus {
  Uploaded = "uploaded",
  Parsing = "parsing",
  Validating = "validating",
  NeedsReview = "needs_review",
  Accepted = "accepted",
  Rejected = "rejected",
  Superseded = "superseded",
}

export enum Shift {
  One = "1",
  Two = "2",
}

export enum Severity {
  Info = "info",
  Warning = "warning",
  Critical = "critical",
}
