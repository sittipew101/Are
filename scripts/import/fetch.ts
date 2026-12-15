// Downloads the latest sources into .cache/content/ (gitignored). Re-run to update (EDRDG asks for regular updates).
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const DIR = '.cache/content'
const LISTS = ['n5', 'n4'].map(l => [l, `https://raw.githubusercontent.com/stephenmk/yomitan-jlpt-vocab/main/original_data/${l}.csv`])
const RELEASE = 'https://api.github.com/repos/scriptin/jmdict-simplified/releases/latest'

mkdirSync(DIR, { recursive: true })
const get = async (url: string) => {
  const res = await fetch(url, { headers: { 'user-agent': 'n5-quest-content-import' } })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res
}
for (const [l, url] of LISTS) writeFileSync(`${DIR}/${l}.csv`, await (await get(url)).text())
const release = (await (await get(RELEASE)).json()) as { tag_name: string; assets: { name: string; browser_download_url: string }[] }
for (const prefix of ['jmdict-examples-eng-', 'kanjidic2-en-']) {
  const asset = release.assets.find(a => a.name.startsWith(prefix) && a.name.endsWith('.json.tgz'))
  if (!asset) throw new Error(`no ${prefix}*.json.tgz in ${release.tag_name}`)
  const file = `${DIR}/${prefix.slice(0, -1)}.tgz`
  writeFileSync(file, Buffer.from(await (await get(asset.browser_download_url)).arrayBuffer()))
  execFileSync('tar', ['xzf', file, '-C', DIR])
  console.log(`fetched ${asset.name}`)
}
writeFileSync(`${DIR}/release.txt`, release.tag_name + '\n')
console.log(`sources ready in ${DIR} (jmdict-simplified ${release.tag_name})`)
