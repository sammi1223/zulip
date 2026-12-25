const {test} = require("node:test");
const assert = require("node:assert/strict");
const {JSDOM, VirtualConsole} = require("jsdom");
const path = require("node:path");
const fs = require("node:fs");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");

function openReport(t) {
    const errors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on("jsdomError", error => errors.push(error.message));
    const {window} = new JSDOM(html, {runScripts:"dangerously", virtualConsole});
    t.after(() => {
        window.close();
        assert.deepEqual(errors, []);
    });
    return window.document;
}
async function load(page, data) {
    const input = page.querySelector("#file");
    const text = typeof data === "string" ? data : JSON.stringify(data);
    const file = {size: Buffer.byteLength(text), text: async () => text};
    Object.defineProperty(input, "files", {value:[file], configurable:true});
    await input.onchange({target:input});
}
async function importValid(page, data) {
    await load(page, data);
    assert.equal(page.querySelector("#notice").textContent, "");
    assert.match(page.querySelector("#source").textContent, /Imported file/);
}
function change(page, selector, value) {
    const field = page.querySelector(selector);
    field.value = value;
    field.dispatchEvent(new page.defaultView.Event("change"));
}
const cards = page => Array.from(page.querySelectorAll("article b"), x => x.textContent);
const cells = page => Array.from(page.querySelectorAll("td"), x => x.textContent);

test("sample data, search, filtered export and reset", async t => {
    const page = openReport(t);
    const first = cells(page)[0];
    assert.ok(first);
    const field = page.querySelector("#filter");
    field.value = "impossible-match";
    field.oninput();
    assert.equal(cells(page).length, 0);
    assert.ok(page.querySelector("#save").disabled);
    field.value = first;
    field.oninput();
    const win = page.defaultView;
    let downloaded;
    win.Blob = Blob;
    win.URL.createObjectURL = blob => { downloaded = blob; return "blob:test"; };
    win.URL.revokeObjectURL = () => {};
    win.HTMLAnchorElement.prototype.click = function () { assert.match(this.download, /\.json$/); };
    page.querySelector("#save").click();
    const rows = JSON.parse(await downloaded.text());
    assert.equal(rows.length, page.querySelectorAll("tbody tr").length);
    assert.equal(String(Object.values(rows[0])[0]), first);
    page.querySelector("#demo").click();
    assert.equal(field.value, "");
});
test("invalid inputs do not overwrite the current report", async t => {
    const page = openReport(t);
    const prior = cells(page);
    for (const [data, warning] of [["{", /Invalid JSON/], [[], /non-empty/], [[{}], /record 1/]]) {
        await load(page, data);
        assert.match(page.querySelector("#notice").textContent, warning);
        assert.deepEqual(cells(page), prior);
    }
});
test("a slow file read cannot replace a newer sample selection", async t => {
    const page = openReport(t);
    const input = page.querySelector("#file");
    const pending = input.onchange({target: {files:[{size:2, text: async () => "[]"}]}});
    page.querySelector("#demo").click();
    await pending;
    assert.equal(page.querySelector("#notice").textContent, "");
    assert.match(page.querySelector("#source").textContent, /Synthetic/);
});
const message = {id:1, subject:"Help",type:"stream",display_recipient:"Ops",sender_id:2,
    stream_id:1, timestamp:3600, flags:["read"],content:"secret"};
test("isolates streams and omits direct messages, sender IDs and body text", async t => {
    const page = openReport(t);
    await importValid(page,{messages:[message,{...message,id:2,subject:"HELP",flags:[]},
        {...message,id:3,stream_id:2,display_recipient:"Sales"},{id:4,type:"private",content:"secret"}]});
    assert.deepEqual(cards(page),["2","3","1"]);
    change(page,"#mode","unread");
    assert.deepEqual(cells(page),["HELP","Ops","2","1","1970-01-01 01:00","1"]);
    assert.ok(!(page.querySelector("tbody").textContent).includes("secret"));
});
test("handles unnamed topics, pagination and duplicate IDs", async t => {
    const page = openReport(t);
    const rows = Array.from({length:51},(_,i) => ({...message,id:i+1,subject:i ? String(i) : ""}));
    await importValid(page, rows);
    assert.equal(page.querySelectorAll("tbody tr").length,50);
    page.querySelector("#more").click();
    assert.ok((cells(page)).includes("(no topic)"));
    await load(page,[message,message]);
    assert.match(page.querySelector("#notice").textContent, /Duplicate ID/);
});
