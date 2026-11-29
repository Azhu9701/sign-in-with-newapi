// HarmonyOS ArkTS 最小接入片段（参考 QS668 生产实现）
// 1. 在 module.json5 的 UIAbility.skills 中声明：
//    { entities: ['entity.system.browsable'], actions: ['ohos.want.action.view'], uris: [{ scheme: 'myapp', host: 'siwna' }] }
// 2. 拉起系统浏览器：
import { common } from '@kit.AbilityKit';
import Want from '@ohos.app.ability.Want';

export function openSiwnaAuthorize(ctx: common.UIAbilityContext, site: string, appId: string): void {
  const origin = site.replace(/\/+$/, '');
  ctx.openLink(`${origin}/authorize?app=${encodeURIComponent(appId)}`);
}

export function parseSiwnaCallback(want: Want, expectedSchemePrefix = 'myapp://siwna/authorized'): string {
  const uri: string = want?.uri ?? '';
  if (!uri.startsWith(expectedSchemePrefix)) return '';
  const q = uri.indexOf('?');
  if (q < 0) return '';
  for (const pair of uri.substring(q + 1).split('&')) {
    const kv = pair.split('=');
    if (kv.length === 2 && kv[0] === 'sk') return decodeURIComponent(kv[1]);
  }
  return '';
}
