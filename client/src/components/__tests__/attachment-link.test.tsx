import "../../test/setup";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";

const downloadConfig = mock(async () => ({
  data: { enabled: true, siteKey: "test-site-key" },
  error: null,
}));

const verifyDownload = mock(async () => ({
  data: { session: "session-token", expiresAt: Date.now() + 60_000 },
  error: null,
}));

mock.module("../../app/runtime", () => ({
  client: { storage: { downloadConfig, verifyDownload } },
}));

mock.module("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}));

// jsdom setup used by the client tests does not provide animation frames, and
// react-modal schedules its open animation with them.
const animationFrame = (callback: FrameRequestCallback) =>
  setTimeout(() => callback(Date.now()), 0) as unknown as number;
Object.assign(globalThis, {
  HTMLCollection: window.HTMLCollection,
  NodeList: window.NodeList,
  requestAnimationFrame: globalThis.requestAnimationFrame ?? animationFrame,
  cancelAnimationFrame: globalThis.cancelAnimationFrame ?? clearTimeout,
});

// Import after the module mocks so the component binds to the mocked runtime.
const { configureModalAppElement } = await import("@rin/ui");
const { AttachmentLink } = await import("../attachment-link");

type WidgetOptions = Parameters<NonNullable<Window["turnstile"]>["render"]>[1];
const renderWidget = mock((_container: HTMLElement, _options: WidgetOptions) => "widget-1");
const removeWidget = mock((_widgetId: string) => {});
const api = { render: renderWidget, remove: removeWidget };

beforeEach(() => {
  downloadConfig.mockClear();
  verifyDownload.mockClear();
  renderWidget.mockClear();
  removeWidget.mockClear();
  window.turnstile = api;
});

afterEach(() => {
  cleanup();
  delete window.turnstile;
  document.getElementById("rin-turnstile-script")?.remove();
});

function openDownload() {
  const view = render(
    <AttachmentLink href="https://example.com/attachments/file.zip" fileName="file.zip">
      file.zip
    </AttachmentLink>,
  );
  view.container.id = "app";
  configureModalAppElement("#app");
  fireEvent.click(view.getByRole("link", { name: /file\.zip/ }));
  return view;
}

describe("AttachmentLink download verification", () => {
  it("always shows the widget once the modal content is mounted", async () => {
    const view = openDownload();
    await waitFor(() => expect(renderWidget).toHaveBeenCalledTimes(1));

    const [container, options] = renderWidget.mock.calls[0]!;
    expect(container.isConnected).toBe(true);
    expect(container.closest(".rin-modal-surface")).not.toBeNull();
    expect(options).toMatchObject({ sitekey: "test-site-key", appearance: "always" });
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "cancel" }));
    });
    expect(removeWidget).toHaveBeenCalledWith("widget-1");
    options.callback("late-token");
    expect(verifyDownload).not.toHaveBeenCalled();
    await waitFor(() => expect(view.queryAllByRole("dialog").length).toBe(0));
  });

  it("shows loading feedback and retries a failed script request", async () => {
    delete window.turnstile;
    const view = openDownload();
    await view.findByRole("status");
    const script = document.getElementById("rin-turnstile-script")!;
    fireEvent.error(script);
    expect((await view.findByRole("alert")).textContent).toBe("download_verify.load_failed");
    expect(script.isConnected).toBe(false);
    fireEvent.click(view.getByRole("button", { name: "download_verify.retry" }));
    const retry = document.getElementById("rin-turnstile-script")!;
    expect(retry).not.toBe(script);
    window.turnstile = api;
    fireEvent.load(retry);
    await waitFor(() => expect(renderWidget).toHaveBeenCalledTimes(1));
    expect(view.queryByRole("status")).toBeNull();
    expect(view.queryByRole("alert")).toBeNull();
    act(() => renderWidget.mock.calls[0]![1]["timeout-callback"]?.());
    expect(view.getByRole("alert").textContent).toBe("download_verify.expired");
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "cancel" }));
    });
    await waitFor(() => expect(view.queryAllByRole("dialog").length).toBe(0));
  });
});
