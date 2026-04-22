/**
 * Robust email validation utilities
 * Replaces weak regex patterns with comprehensive validation
 */

/**
 * Enhanced email validation with multiple checks
 * @param email - Email address to validate
 * @returns True if email is valid, false otherwise
 */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== "string") {
    return false;
  }

  // Trim and normalize
  const trimmed = email.trim();
  
  // Basic length checks
  if (trimmed.length < 5 || trimmed.length > 254) {
    return false;
  }

  // Check for single @ symbol
  const atIndex = trimmed.indexOf("@");
  const lastAtIndex = trimmed.lastIndexOf("@");
  if (atIndex === -1 || atIndex !== lastAtIndex) {
    return false;
  }

  // Split into local and domain parts
  const localPart = trimmed.substring(0, atIndex);
  const domainPart = trimmed.substring(atIndex + 1);

  // Validate local part (before @)
  if (!isValidLocalPart(localPart)) {
    return false;
  }

  // Validate domain part (after @)
  if (!isValidDomainPart(domainPart)) {
    return false;
  }

  // Additional RFC 5322 compliance checks
  return isRFC5322Compliant(trimmed);
}

/**
 * Validates the local part of an email (before @)
 */
function isValidLocalPart(localPart: string): boolean {
  if (!localPart || localPart.length > 64) {
    return false;
  }

  // Cannot start or end with a dot
  if (localPart.startsWith(".") || localPart.endsWith(".")) {
    return false;
  }

  // Cannot have consecutive dots
  if (localPart.includes("..")) {
    return false;
  }

  // Check allowed characters (simplified but secure)
  const localPartRegex = /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
  return localPartRegex.test(localPart);
}

/**
 * Validates the domain part of an email (after @)
 */
function isValidDomainPart(domainPart: string): boolean {
  if (!domainPart || domainPart.length > 253) {
    return false;
  }

  // Cannot start or end with a hyphen
  if (domainPart.startsWith("-") || domainPart.endsWith("-")) {
    return false;
  }

  // Cannot start or end with a dot
  if (domainPart.startsWith(".") || domainPart.endsWith(".")) {
    return false;
  }

  // Split into labels (parts separated by dots)
  const labels = domainPart.split(".");
  
  // Must have at least 2 labels (e.g., example.com)
  if (labels.length < 2) {
    return false;
  }

  // Validate each label
  for (const label of labels) {
    if (!isValidDomainLabel(label)) {
      return false;
    }
  }

  // TLD (last label) must be at least 2 characters
  const tld = labels[labels.length - 1];
  if (tld.length < 2) {
    return false;
  }

  return true;
}

/**
 * Validates a single domain label
 */
function isValidDomainLabel(label: string): boolean {
  if (!label || label.length > 63) {
    return false;
  }

  // Cannot start or end with hyphen
  if (label.startsWith("-") || label.endsWith("-")) {
    return false;
  }

  // Only alphanumeric characters and hyphens
  const labelRegex = /^[a-zA-Z0-9-]+$/;
  return labelRegex.test(label);
}

/**
 * RFC 5322 compliance check (simplified)
 */
function isRFC5322Compliant(email: string): boolean {
  // More comprehensive regex for final validation
  const rfc5322Regex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  return rfc5322Regex.test(email);
}

/**
 * Normalizes email address for consistent storage and comparison
 * @param email - Email address to normalize
 * @returns Normalized email address or null if invalid
 */
export function normalizeEmail(email: string): string | null {
  if (!isValidEmail(email)) {
    return null;
  }

  // Convert to lowercase and trim
  const normalized = email.trim().toLowerCase();
  
  // Additional normalization can be added here if needed
  // (e.g., removing dots from Gmail addresses, handling + aliases)
  
  return normalized;
}

/**
 * Validates and normalizes email in one step
 * @param email - Email address to validate and normalize
 * @returns Object with validation result and normalized email
 */
export function validateAndNormalizeEmail(email: string): {
  isValid: boolean;
  normalizedEmail: string | null;
  error?: string;
} {
  if (!email || typeof email !== "string") {
    return {
      isValid: false,
      normalizedEmail: null,
      error: "Email address is required",
    };
  }

  const trimmed = email.trim();
  if (trimmed.length === 0) {
    return {
      isValid: false,
      normalizedEmail: null,
      error: "Email address cannot be empty",
    };
  }

  if (trimmed.length > 254) {
    return {
      isValid: false,
      normalizedEmail: null,
      error: "Email address is too long",
    };
  }

  const normalizedEmail = normalizeEmail(trimmed);
  if (!normalizedEmail) {
    return {
      isValid: false,
      normalizedEmail: null,
      error: "Please enter a valid email address",
    };
  }

  return {
    isValid: true,
    normalizedEmail,
  };
}

/**
 * Checks if an email domain is from a known disposable email provider
 * Basic implementation - can be expanded with comprehensive lists
 */
export function isDisposableEmail(email: string): boolean {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    return false;
  }

  const domain = normalizedEmail.split("@")[1];
  
  // Basic list of known disposable email domains
  const disposableDomains = new Set([
    "10minutemail.com",
    "mailinator.com", 
    "tempmail.org",
    "guerrillamail.com",
    "yopmail.com",
    "throwaway.email",
    "temp-mail.org",
  ]);

  return disposableDomains.has(domain);
}