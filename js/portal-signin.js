/* One sign-in for every page: main email, extra sign-in email, or phone number. */
(function (root) {
  "use strict";
  const NOT_FOUND = ["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"];
  const MESSAGES = {
    "auth/invalid-email": "Enter a valid email address or phone number.",
    "auth/wrong-password": "Incorrect email, phone number, or password.",
    "auth/user-not-found": "Incorrect email, phone number, or password.",
    "auth/invalid-credential": "Incorrect email, phone number, or password.",
    "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
    "auth/user-disabled": "This account is disabled. Contact an administrator.",
    "auth/network-request-failed": "Could not connect. Check your connection and try again.",
  };
  function failure(code) { return Object.assign(Error(MESSAGES[code]), { code }); }
  async function request(name, data) {
    let response, body;
    try {
      response = await fetch("https://us-central1-nualphaphi-6b330.cloudfunctions.net/" + name, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }),
      });
      body = await response.json();
    } catch (_) { throw failure("auth/network-request-failed"); }
    if (body.error) throw Error(body.error.message || MESSAGES["auth/invalid-credential"]);
    if (!response.ok && response.ok !== undefined) throw failure("auth/network-request-failed");
    return body.result;
  }
  root.napSignIn = async function (identifier, password) {
    identifier = String(identifier || "").trim();
    if (!identifier || !password) throw Error("Enter your email or phone number, and your password.");
    const auth = firebase.auth();
    if (!identifier.includes("@")) {
      const result = await request("phoneSignIn", { phone: identifier, password });
      return auth.signInWithCustomToken(result.token);
    }
    try { return await auth.signInWithEmailAndPassword(identifier, password); }
    catch (error) {
      if (!NOT_FOUND.includes(error.code)) throw error;
      // Not a main email with this password. It may be an extra sign-in email.
      const result = await request("emailAliasSignIn", { email: identifier, password });
      return auth.signInWithCustomToken(result.token);
    }
  };
  root.napSignInError = error => MESSAGES[error?.code] || error?.message || "Something went wrong. Please try again.";
})(globalThis);
