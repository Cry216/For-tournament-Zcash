import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const asset = name => path.join(dir, 'assets', name);
const log = name => path.join(dir, 'logs', name);
const repo = path.resolve(process.env.ZECGUARD_SOURCE ?? path.join(dir,'../source/zecguard'));
const app = pathToFileURL(path.join(repo, 'release/ZecGuard.html')).href;
const posRepo = path.resolve(process.env.POS_SOURCE ?? path.join(dir,'../source/pos'));
const pos = pathToFileURL(path.join(posRepo,'docs/index.html')).href;
const packagePath = process.env.CHROMIUM_PACKAGE;
const {chromium} = await import(pathToFileURL(path.join(repo,'node_modules/playwright/index.mjs')).href);
const pack = packagePath ? (await import(pathToFileURL(packagePath).href)).default : null;
const orderFile = readFileSync(asset('orders.json'));
const oracle = JSON.parse(orderFile.toString());
const mode = process.argv[2];
assert.ok(mode === 'capture' || mode === 'verify', 'usage: node replay.mjs capture|verify');
const ordered = Object.fromEntries(oracle.orders.map(o => [o.id, o]));
const hash = data => createHash('sha256').update(data).digest('hex');
const git = (cwd, args) => execFileSync('git', args, {cwd, encoding:'utf8'}).trim();
assert.equal(git(repo,['rev-parse','HEAD']), 'f42ec6dca04899aa28856434806f6a8d2cefdebf');
assert.equal(git(posRepo,['rev-parse','HEAD']), '887c6fb2441801351d3709fdcc6206e2fac9a06d');
assert.equal(git(repo,['status','--porcelain','--untracked-files=no']), '');
assert.equal(git(posRepo,['status','--porcelain','--untracked-files=no']), '');
assert.equal(hash(readFileSync(new URL(app))), '1a08f26fd40a6c4507768407f2f7f9c4c213902c53338c2522f3bc028ae17859');
assert.equal(hash(orderFile), '89756c19201a4989c097fdb78ada7cd4d8af50becea578be27a23439c4ef8adc');
assert.equal(hash(readFileSync(asset('invoice-POS-A.txt'))), '770fcee7e9d55b5d6d041e6f1f77fbd8565427544865c421ed9efe84ea7135b2');
assert.equal(hash(readFileSync(asset('invoice-POS-B.txt'))), '8f4331c739605a9cba316058429e71d2578a38384c67f480585d2acad3544af3');

const zec = n => (n / 100_000_000).toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
const browser = await chromium.launch({
  executablePath: pack ? await pack.executablePath() : process.env.CHROMIUM_PATH,
  args:[...(pack?.args ?? []),'--disable-background-networking', '--disable-component-update', '--no-default-browser-check'],
  headless:true,
});
const pageErr = [];
const network = [];
const context = await browser.newContext({colorScheme:'light', viewport:{width:1366,height:900},
  deviceScaleFactor:2, locale:'en-US', offline:true, serviceWorkers:'block',
});
await context.route(/^https?:\/\//, route=>route.abort('internetdisconnected'));
context.on('request', req => { if(/^https?:\/\//.test(req.url())) network.push(req.url()); });
context.on('page',page=>page.on('pageerror',err=>pageErr.push(String(err))));
const page = await context.newPage();
const records = [];
const needText = async (el, str) => assert.equal((await el.innerText()).trim(),str);
const head = /Invoice matches|Invoice mismatch/;

function assertPng(b) {
  assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(b.readUInt8(24), 8, 'PNG depth');
  assert.equal(b.readUInt8(25), 2, 'PNG RGB with no alpha');
  assert.equal(b.readUInt8(28), 0, 'PNG non-interlaced');
  assert.ok(b.readUInt32BE(16)*b.readUInt32BE(20) <= 12_000_000);
  assert.ok(b.length <= 5*1024*1024);
}

try {
  if(mode === 'capture') {
    for (const order of oracle.orders) {
      await page.goto(pos);
      // Test through the public page's controls, not by calling a QR library ourselves.
      assert.equal(await page.locator('#address').inputValue(),order.payments[0].address);
      await page.locator('#amount').fill(zec(order.payments[0].zatoshis));
      await page.locator('#memo').fill(order.payments[0].memoUtf8);
      await page.locator('#label').fill('');
      if(order.payments.length === 2) {
        await page.locator('#split').check();
        assert.equal(await page.locator('#address2').inputValue(),order.payments[1].address);
        await page.locator('#amount2').fill(zec(order.payments[1].zatoshis));
      } else {
        assert.equal(await page.locator('#split').isChecked(),false);
      }
      await page.getByRole('button',{name:'Generate payment QR'}).click();
      await page.locator('#status.ok').waitFor();
      await needText(page.locator('#qrCaption'),'Scan with a Zcash wallet — total 0.07 ZEC');
      await page.locator('#qr svg').waitFor();
      const png = await page.locator('#qr').screenshot({path:asset(order.id+'.png'),
        animations:'disabled', type:'png', omitBackground:false});
      assertPng(png);
      await page.screenshot({path:asset('checkout-'+order.id+'.png'),fullPage:true,type:'png'});
      records.push({atUtc:new Date().toISOString(), order:order.id, sourceSha:git(posRepo,['rev-parse','HEAD']),
        source:'browser screenshot of unchanged #qr rendered by the external checkout UI',
        sha256:hash(png), width:png.readUInt32BE(16), height:png.readUInt32BE(20)});
    }
  } else {
    for (const [qrId,invoiceId,status,code] of [
      ['POS-A','POS-A','match',0],['POS-B','POS-B','match',0],['POS-B','POS-A','mismatch',1],
    ]) {
      const qr = asset(qrId+'.png');
      const invoice = asset('invoice-'+invoiceId+'.txt');
      const request = ordered[qrId], expected = ordered[invoiceId];
      assertPng(readFileSync(qr));
      await page.goto(app);
      await page.getByLabel('Expected network').selectOption('test');
      await page.getByRole('button',{name:'QR image',exact:true}).click();
      await page.locator('input[type=file]').setInputFiles(qr);
      await page.getByLabel('QR decoded').waitFor();
      const decoded = await page.getByLabel('QR decoded').inputValue();
      assert.ok(decoded.startsWith('zcash:'));
      const reference = readFileSync(invoice,'utf8').trimEnd();
      assert.notEqual(decoded, reference, 'Oracle must not be a copy of the decoded request');
      await page.getByRole('button',{name:'Invoice link',exact:true}).click();
      await page.getByLabel('Invoice link').fill(reference);
      await page.getByRole('button',{name:'Inspect payment',exact:true}).click();
      await needText(page.getByRole('heading',{name:head}),status==='match'?'Invoice matches':'Invoice mismatch');
      const totals = await page.locator('.metrics .money').allTextContents();
      assert.deepEqual(totals.map(s=>s.trim()),['0.07 ZEC','0.07 ZEC']);
      const diff = status==='match'?[]:[{kind:'amount',actual:0,expected:0},{kind:'extra',actual:1}];
      const warnings = request.payments.length===1?[]:['MULTIPLE','TRANSPARENT'];
      const expectedReport = {schema:'zecguard/v1',status,network:'test',outputs:request.payments.length,
        warnings,expectedOutputs:expected.payments.length,differences:diff};
      const downloaded = page.waitForEvent('download');
      await page.getByRole('button',{name:'Export JSON',exact:true}).click();
      const json = readFileSync(await (await downloaded).path(),'utf8');
      assert.deepEqual(JSON.parse(json),expectedReport);
      const name = qrId+'-QR__'+invoiceId+'-invoice';
      writeFileSync(log(name+'.browser.json'),json);
      await page.screenshot({path:asset(name+'.png'),fullPage:true,type:'png'});
      const rows = page.locator('details.payment');
      assert.equal(await rows.count(), request.payments.length);
      for(const [idx,out] of request.payments.entries()) {
        const row = rows.nth(idx);
        await needText(row.locator('.address code'),out.address);
        await needText(row.locator('summary .money'),zec(out.zatoshis)+' ZEC');
        if(out.memoUtf8) {
          await row.getByRole('button',{name:/Show memo/}).click();
          await needText(row.locator('.memo-details code'),Buffer.from(out.memoUtf8).toString('hex').match(/../g).join(' '));
        }
      }
      const cli = spawnSync(process.execPath,['src/cli.ts','--request',qr,'--invoice',invoice,'--network','test'],
        {cwd:repo,encoding:'utf8',timeout:10000});
      assert.ifError(cli.error);
      assert.equal(cli.stderr,'');
      assert.equal(cli.status,code,cli.stdout);
      assert.deepEqual(JSON.parse(cli.stdout),expectedReport);
      writeFileSync(log(name+'.cli.json'),cli.stdout);
      records.push({atUtc:new Date().toISOString(),qrId,invoiceId,requestSha256:hash(readFileSync(qr)),
        invoiceSha256:hash(readFileSync(invoice)),browserHeading:status,totals,cliExit:cli.status,
        addressesAmountsAndMemo:'checked in UI',matchesExpectedReportedDifferences:true,oracleIsNotDecodedUri:true});
    }
  }
  assert.deepEqual(network, []);
  assert.deepEqual(pageErr, []);
  const report = {browser:browser.version(),node:process.version,offline:true,httpRequests:network,
    unresolvedPageErrors:pageErr,records};
  writeFileSync(log(mode+'.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
} finally {
  await browser.close();
}
