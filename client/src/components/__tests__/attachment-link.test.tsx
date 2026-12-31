import "../../test/setup";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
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
  requestAnimationFrame: globalThis.requestAnimationFrame ?? animationFrame,
  cancelAnimationFrame: globalThis.cancelAnimationFrame ?? clearTimeout,
});

// Import after the module mocks so the component binds to the mocked runtime.
const { AttachmentLink } = await import("../attachment-link");

const renderWidget = mock((_container: HTMLElement, _options: { sitekey: string }) => "widget-1");
const removeWidget = mock((_widgetId: string) => {});
const resetWidget = mock((_widgetId: string) => {});

beforeEach(() => {
  downloadConfig.mockClear();
  verifyDownload.mockClear();
  renderWidget.mockClear();
  removeWidget.mockClear();
  resetWidget.mockClear();
  Object.assign(window, {
    turnstile: { render: renderWidget, remove: removeWidget, reset: resetWidget },
  });
});

afterEach(() => {
  cleanup();
  document.querySelectorAll(".ReactModalPortal").forEach((node) => node.remove());
});

describe("AttachmentLink download verification", () => {
  it("mounts the Turnstile widget only after the dialog content is in the DOM", async () => {
    // react-modal renders its children one update after `isOpen` flips, so the
    // widget effect must wait for the container node instead of the open flag.
    const { getByRole } = render(
      <AttachmentLink href="https://example.com/attachments/file.zip" fileName="file.zip">
        file.zip
      </AttachmentLink>,
    );

    fireEvent.click(getByRole("link", { name: /file\.zip/ }));

    await waitFor(() => expect(renderWidget).toHaveBeenCalledTimes(1));

    const [container, options] = renderWidget.mock.calls[0]!;
    expect(container.isConnected).toBe(true);
    expect(container.closest(".rin-modal-surface")).not.toBeNull();
    expect(options).toMatchObject({ sitekey: "test-site-key" });
  });
});
