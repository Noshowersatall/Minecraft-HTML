const H = require('./harness');
(async () => {
  const F = process.env.F || '../dist/minecraft.html';
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, {});
  const info = await page.evaluate(() => ({ items: ['crossbow','potion','splash_potion','cod','salmon','rabbit','golden_carrot','hay_block','cactus','spider_eye','crimson_fungus','saddle','lead','name_tag','white_carpet','chest','golden_apple','bone','brush','phantom_membrane','ghast_tear','gold_ingot','golden_sword','quartz','obsidian','crying_obsidian','soul_sand','blackstone','spectral_arrow','gravel','fire_charge','leather','string','ender_pearl','iron_nugget','magma_cream','warped_fungus','enchanted_book','iron_boots','glass_bottle','turtle_scute','cooked_cod'].map(i => i + ':' + !!ITEMS[i]).join(' '), mobs: Object.keys(MOB_TYPES).join(','), effects: typeof EFFECTS !== 'undefined' ? Object.keys(EFFECTS).join(',') : 'none', ver: Assets.entityVersion, vm: VM.enabled, ent: Object.keys(ENTITY_IMG).filter(k=>ENTITY_IMG[k]&&ENTITY_IMG[k].imported).length }));
  console.log(JSON.stringify(info, null, 1));
  await H.shot(page, 'smoke');
  console.log('ERRORS', JSON.stringify(errs.slice(0, 5)));
  await ctx.close();
})();
