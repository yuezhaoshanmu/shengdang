import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("screens", { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("INFO:"))
      errors.push(m.text().slice(0, 280));
  });
  await p.goto(process.env.URL || "http://localhost:5178");
  await p.waitForFunction(() =>
    document.querySelector("#hint").innerText.includes("拖动"),
  );
  await p.locator("#sound").click();
  await p.keyboard.press("Space");
  async function frame(t, name = t) {
    await p.locator("#seek").evaluate((e, val) => {
      e.value = val;
      e.dispatchEvent(new Event("input"));
    }, t);
    await p.waitForTimeout(420);
    await p.screenshot({ path: "screens/" + name + ".jpg" });
  }
  await p.keyboard.press("h");
  for (const t of [
    0, 1.5, 5, 9.2, 11.4, 13.5, 16.4, 18.2, 22, 25.5, 27.8, 30.2, 30.5,
  ]) {
    await frame(t);
    if (t === 16.4) {
      const a = await p.screenshot();
      await p.waitForTimeout(400);
      assert(a.equals(await p.screenshot()), "Paused pose drift");
    }
  }
  // Verify final tableau stops auto-looping (stays at 30.5s rather than resetting to 0)
  await p.locator("#seek").evaluate((e) => {
    e.value = 30.1;
    e.dispatchEvent(new Event("input"));
  });
  await p.keyboard.press("Space"); // resume
  await p.waitForTimeout(900);
  const endVal = await p.locator("#seek").evaluate((e) => Number(e.value));
  assert.equal(endVal, 30.5, "Final tableau must not auto-loop to 0");
  await p.keyboard.press("Space"); // pause again

  await p.setViewportSize({ width: 390, height: 844 });
  for (const t of [0, 5, 9.2, 11.4, 16.4, 25.5, 30.5])
    await frame(t, "vertical-" + t);

  await p.setViewportSize({ width: 1000, height: 640 });
  await p.keyboard.press("h");
  await frame(14, "paused");
  await p.locator("#photo").setInputFiles(["screens/1.5.jpg", "screens/paused.jpg"]);
  await p.waitForFunction(() => !document.querySelector("#mode").hidden);
  await p.keyboard.press("Space");
  await frame(14, "album");
  await p.mouse.click(500, 424);
  await p.waitForSelector("dialog[open]");
  await p.waitForFunction(
    () => document.querySelector("#pic").naturalWidth > 0,
  );
  await p.locator("#closeCard").click();
  assert.equal(await p.locator("#hands").isHidden(), true);
  await p.setViewportSize({ width: 390, height: 844 });
  await frame(14, "mobile");
  console.log("runtime errors", errors);
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
