import { test, expect } from '@playwright/test';
for (const path of ['/', '/hub/']) {
  test('closed curtain precedes JavaScript on every refresh of ' + path, async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(() => sessionStorage.setItem('tb-xmas-popup-2026','1'));
    for (let visit=0; visit<2; visit++) {
      let resume;
      const paused = new Promise(resolve => {resume=resolve});
      await page.route('**/*.js', async route => {
        await paused;
        await route.continue();
      });
      if (visit) await page.reload({waitUntil:'commit'});
      else await page.goto(path,{waitUntil:'commit'});
      const curtain=page.locator('#root > .reveal-tb');
      try {
        await expect(curtain).toBeVisible();
        await expect(curtain).toHaveCSS('background-color','rgb(112, 21, 42)');
        expect(await page.evaluate(()=>[[2,2],[195,422],[388,842]].every(
          ([x,y])=>document.elementFromPoint(x,y)?.closest('.reveal-tb')
        ))).toBe(true);
      } finally { resume(); }
      await expect(curtain).toHaveClass(/enter/);
      if(visit) await page.getByText('Skip intro').click();
      await expect(curtain).toHaveCount(0);
      await page.unroute('**/*.js');
    }
  });
}
