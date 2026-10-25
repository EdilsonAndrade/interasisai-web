import { runEmbeddedSignup, SIGNUP_IDS_TIMEOUT_MS, type FacebookSdk } from "./metaEmbeddedSignup";

type LoginCallback = Parameters<FacebookSdk["login"]>[0];

function fakeSdk() {
  let callback: LoginCallback = () => {};
  const sdk: FacebookSdk = {
    init: jest.fn(),
    login: jest.fn((cb: LoginCallback) => {
      callback = cb;
    }),
  };
  return { sdk, respond: (code?: string) => callback({ authResponse: code ? { code } : null }) };
}

function postFromMeta(data: unknown, origin = "https://www.facebook.com") {
  window.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(data), origin }));
}

describe("runEmbeddedSignup", () => {
  afterEach(() => jest.useRealTimers());

  it("opens the Meta window with coexistence and resolves with code and ids", async () => {
    const { sdk, respond } = fakeSdk();
    const promise = runEmbeddedSignup(sdk, "cfg-1", "coexistence");

    expect(sdk.login).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        config_id: "cfg-1",
        response_type: "code",
        extras: expect.objectContaining({ featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" }),
      }),
    );

    postFromMeta({
      type: "WA_EMBEDDED_SIGNUP",
      event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
      data: { phone_number_id: "pn-1", waba_id: "waba-1" },
    });
    respond("code-1");

    await expect(promise).resolves.toEqual({ ok: true, code: "code-1", wabaId: "waba-1", phoneNumberId: "pn-1" });
  });

  it("does not ask for coexistence when the client chooses a new number", () => {
    const { sdk } = fakeSdk();
    void runEmbeddedSignup(sdk, "cfg-1", "cloud_api");

    const options = (sdk.login as jest.Mock).mock.calls[0][1];
    expect(options.extras.featureType).toBeUndefined();
  });

  it("ignores messages from other origins and reports cancellation", async () => {
    const { sdk, respond } = fakeSdk();
    const promise = runEmbeddedSignup(sdk, "cfg-1", "cloud_api");

    postFromMeta(
      { type: "WA_EMBEDDED_SIGNUP", event: "FINISH", data: { phone_number_id: "x", waba_id: "y" } },
      "https://evil.example.com",
    );
    postFromMeta({ type: "WA_EMBEDDED_SIGNUP", event: "CANCEL", data: { current_step: "PHONE_NUMBER_SETUP" } });
    respond();

    await expect(promise).resolves.toEqual({ ok: false, reason: "cancelled" });
  });

  it("fails when Meta returns the code but never the phone number", async () => {
    jest.useFakeTimers();
    const { sdk, respond } = fakeSdk();
    const promise = runEmbeddedSignup(sdk, "cfg-1", "cloud_api");

    respond("code-1");
    jest.advanceTimersByTime(SIGNUP_IDS_TIMEOUT_MS);

    await expect(promise).resolves.toEqual({ ok: false, reason: "noPhone" });
  });
});
