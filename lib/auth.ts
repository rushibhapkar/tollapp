// // ---------------------------------------------------------------------------
// // DUMMY AUTH — for development/testing only.
// // To go live: replace validateCredentials() below with a real API call
// // (e.g. POST to /api/auth/login backed by a database), and set the cookie
// // from the server response instead of client-side. Nothing else in the app
// // needs to change — login page and middleware both call these functions only.
// // ---------------------------------------------------------------------------

// export const DUMMY_CREDENTIALS = {
//   email: "abcd@gmail.com",
//   password: "1234",
// };

// const AUTH_COOKIE_NAME = "authToken";
// const AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours
// // 
// export async function validateCredentials(
//   email: string,
//   password: string
// ): Promise<boolean> {
//   // TODO: swap this block for a real API call, e.g.:
//   // const res = await fetch("/api/auth/login", {
//   //   method: "POST",
//   //   headers: { "Content-Type": "application/json" },
//   //   body: JSON.stringify({ email, password }),
//   // });
//   // return res.ok;

//   await new Promise((resolve) => setTimeout(resolve, 500)); // simulate network delay
//   return (
//     email === DUMMY_CREDENTIALS.email && password === DUMMY_CREDENTIALS.password
//   );
// }

// export function setAuthCookie() {
//   document.cookie = `${AUTH_COOKIE_NAME}=dummy-session-token; path=/; max-age=${AUTH_COOKIE_MAX_AGE_SECONDS}`;
// }

// export function clearAuthCookie() {
//   document.cookie = `${AUTH_COOKIE_NAME}=; path=/; max-age=0`;
// }


// ---------------------------------------------------------------------------
// Admin account is still a hardcoded constant for simplicity — this is the
// account that can access /admin to create users and add credit. Regular
// user accounts (created via the admin page) are stored in data/users.json
// and validated in app/api/auth/login/route.ts using lib/users.ts.
//
// The actual login cookie is now set SERVER-SIDE (httpOnly) by
// app/api/auth/login/route.ts, not from the browser — safer, since client-side
// JS can no longer read or tamper with the session cookie.
// ---------------------------------------------------------------------------

export const DUMMY_ADMIN = {
  username: "admin@fastag.com",
  password: "admin123",
};

export const CREDIT_COST_PER_DOWNLOAD = 50;