import Cookies from "js-cookie";

const KEY = "goodstate-current-user";

const session = Cookies.withAttributes({ expires: 365, sameSite: "strict" });

/** Signs a user in on this device, keeping their id in a cookie for a year. */
export function setSession(userId: string): void {
	session.set(KEY, userId);
}

/** Returns the id of the signed-in user. */
export function getSession(): string | undefined {
	return session.get(KEY);
}

/** Signs the user out on this device by removing the session cookie. */
export function clearSession(): void {
	session.remove(KEY);
}
