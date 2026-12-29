// The counter component of www.o2.cz (class d3-show in its design system),
// rewritten from its behaviour of 29 December 2026: it remembers the number sent
// by the server, writes 0, waits until it is on the screen and then writes every
// step in a timer of its own. The final number follows the last step in one task.
export const runComponent = `function runCounters(slow = 1) {
  for (const el of document.querySelectorAll(".d3-show.d3-show--number")) {
    const number = Number(el.textContent || "0");
    el.classList.remove("d3-show");
    el.textContent = "0";
    const show = (value) => {
      el.textContent = String(value);
      const stride = 750 / number < 2 ? 10 : 1;
      if (value + stride < number) setTimeout(() => show(value + stride), (window.pauseAt === value ? 1500 : 750 / number * stride) * slow);
      else el.textContent = String(number);
    };
    new IntersectionObserver((entries, observer) => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      if (number) show(1);
    }).observe(el);
  }
}`;
/** The page as the server sends it, with the component waiting to be started. */
export const asServed = (html) =>
  html.replaceAll(/(?<!d3-show )d3-show--number/g, "d3-show d3-show--number").replace("</body>", `<script>${runComponent}</script></body>`);
/** Start the component, bring the counter to the screen and wait for its end. */
export const finish = (tab, wait = 1600) =>
  tab.evaluate((wait) => {
    runCounters();
    document.querySelector(".d3-show--number").scrollIntoView({ block: "center" });
    return new Promise((done) => setTimeout(done, wait));
  }, wait);
