// Central site-wide constants. Social links live in the site_socials table (superadmin > Social links).
export const SITE_URL = "https://www.cloudperfumebd.com";

/** Posts written from these accounts are the site's own, so they are credited to Cloud PerfumeBD, not to a person. */
export const EDITORIAL_USERNAMES: string[] = ["rafidelahi"];
export const isEditorialAuthor = (username?: string | null) => !!username && EDITORIAL_USERNAMES.includes(username);

export const SUPPORT_EMAIL = "support@cloudperfumebd.com";
