const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('css/portal-sidebar.css','utf8'),html=fs.readFileSync('portal-home.html','utf8');
test('the icon sidebar applies only where a cursor can hover',()=>{
 assert.match(css,/@media \(min-width: 861px\) and \(hover: hover\) and \(pointer: fine\)/);
 assert.match(css,/:not\(:hover\):not\(\.uses-tab:focus-within\)/);
});
test('closed sidebar controls stay reachable by keyboard and keep their names',()=>{
 assert.doesNotMatch(css,/display: none|visibility: hidden/);
 for(const button of html.match(/<button class="portal-shell__nav-btn[\s\S]*?<\/button>/g))assert.match(button,/<svg[\s\S]*<span>[^<]+<\/span>/);
});
