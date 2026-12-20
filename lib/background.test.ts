import { afterEach, describe, expect, it, vi } from "vitest";

import { configureBackground, runInBackground } from "@/lib/background";

afterEach(() => configureBackground(null));

describe("runInBackground", () => {
  it("menyerahkan kerja ke scheduler yang dipasang (after() di server)", async () => {
    const scheduled: (() => Promise<unknown>)[] = [];
    configureBackground((task) => scheduled.push(task));
    const task = vi.fn().mockResolvedValue("ok");

    runInBackground("tes", task);
    expect(task).not.toHaveBeenCalled();

    await scheduled[0]!();
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("tetap menjalankan kerja jika scheduler melempar (di luar request)", async () => {
    configureBackground(() => {
      throw new Error("after() di luar request");
    });
    const task = vi.fn().mockResolvedValue("ok");

    runInBackground("tes", task);

    await vi.waitFor(() => expect(task).toHaveBeenCalledTimes(1));
  });

  it("menelan dan mencatat error kerja", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    runInBackground("tes", () => Promise.reject(new Error("mati")));
    await vi.waitFor(() =>
      expect(log).toHaveBeenCalledWith("[tes] gagal di latar", expect.any(Error)),
    );
    log.mockRestore();
  });
});
