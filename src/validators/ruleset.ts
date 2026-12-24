// @ts-nocheck
// Generated from src/schemas.ts by scripts/validators.ts — do not edit by hand.
// Run `npm run validators` to regenerate after changing a schema.

function ucs2length(str) {
  const len = str.length;
  let length = 0;
  let pos = 0;
  let value;
  while (pos < len) {
    length++;
    value = str.charCodeAt(pos++);
    if (value >= 0xd800 && value <= 0xdbff && pos < len) {
      value = str.charCodeAt(pos);
      if ((value & 0xfc00) === 0xdc00) pos++;
    }
  }
  return length;
}

function equal(a, b) {
  if (a === b) return true;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    if (a.constructor !== b.constructor) return false;
    if (Array.isArray(a)) {
      const length = a.length;
      if (length !== b.length) return false;
      for (let i = length; i-- !== 0;) if (!equal(a[i], b[i])) return false;
      return true;
    }
    if (a.constructor === RegExp) return a.source === b.source && a.flags === b.flags;
    if (a.valueOf !== Object.prototype.valueOf) return a.valueOf() === b.valueOf();
    if (a.toString !== Object.prototype.toString) return a.toString() === b.toString();
    const keys = Object.keys(a);
    const length = keys.length;
    if (length !== Object.keys(b).length) return false;
    for (let i = length; i-- !== 0;) if (!Object.prototype.hasOwnProperty.call(b, keys[i])) return false;
    for (let i = length; i-- !== 0;) if (!equal(a[keys[i]], b[keys[i]])) return false;
    return true;
  }
  return a !== a && b !== b;
}

const namePattern0 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[a-z][A-Za-z0-9_]*$";
const namePattern1 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$";

"use strict";
export const ruleset = validate21;
const schema6 = {"$defs":{"effect":{"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"$ref":"#/$defs/exprMap"}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"$ref":"#/$defs/name"},"n":{"$ref":"#/$defs/expr"},"d":{"$ref":"#/$defs/expr"}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"$ref":"#/$defs/expr"},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"$ref":"#/$defs/name"},"as":{"$ref":"#/$defs/name"},"fields":{"$ref":"#/$defs/exprMap"}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"$ref":"#/$defs/expr"}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"$ref":"#/$defs/expr"},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"$ref":"#/$defs/name"},"in":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"offer":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}},"default":{"$ref":"#/$defs/exprMap"}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":namePattern1},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"$ref":"#/$defs/name"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"subject":{"$ref":"#/$defs/expr"}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]},"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","ruleset"],"properties":{"format":{"const":4},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"open":{"type":"array","items":{"type":"string"}},"modules":{"type":"array","items":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"uniqueItems":true},"uses":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"pattern":{"$ref":"#/$defs/name"},"with":{"type":"object"}},"required":["pattern"]}},"seats":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1,"uniqueItems":true},"enums":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"array","items":{"type":"string","pattern":"^[A-Za-z0-9_./-]+$"},"minItems":1,"uniqueItems":true}},"tables":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{}},"space":{"type":"object","additionalProperties":false,"properties":{"grid":{"enum":["square","none"]},"adjacency":{"enum":[4,8]},"corners":{"enum":["open","closed"]},"unit":{"type":"integer","minimum":1},"increment":{"type":"integer","minimum":1},"vertical":{"type":"boolean"},"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"layers":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"mutable":{"type":"boolean"},"doc":{"type":"string"},"public":{"type":"boolean"}},"required":["type","default"]}},"blocksMove":{"$ref":"#/$defs/expr"},"blocksSight":{"$ref":"#/$defs/expr"},"size":{"type":"object","additionalProperties":false,"properties":{"min":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":3},"max":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":3}},"required":[]},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"$ref":"#/$defs/expr"},"message":{"type":"string"}},"required":["that","message"]}},"places":{"type":"array","items":{"$ref":"#/$defs/name"},"uniqueItems":true},"map":{"type":"object","additionalProperties":false,"properties":{"standard":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"only":{"type":"boolean"}},"required":["standard"]},"levels":{"type":"integer","minimum":1}},"required":["grid"]},"globals":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","object"],"additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"doc":{"type":"string"}},"required":["type"]}},"kinds":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"agent":{"type":"object","additionalProperties":false,"properties":{"seat":{"$ref":"#/$defs/name"}},"required":["seat"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"fields":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","object"],"additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"doc":{"type":"string"},"public":{"type":"boolean"}},"required":["type"]}},"derived":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"value":{"$ref":"#/$defs/expr"},"each":{"$ref":"#/$defs/name"},"doc":{"type":"string"}},"required":["type","value"]}},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"$ref":"#/$defs/expr"},"message":{"type":"string"}},"required":["that","message"]}},"public":{"type":"boolean"}},"required":[]}},"relations":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"from":{"$ref":"#/$defs/name"},"to":{"$ref":"#/$defs/name"},"inverse":{"$ref":"#/$defs/name"},"doc":{"type":"string"}},"required":["from","to"]}},"signals":{"type":"object","propertyNames":{"pattern":namePattern1},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"$ref":"#/$defs/typeMap"},"doc":{"type":"string"},"returns":{"$ref":"#/$defs/typeMap"}},"required":[]}},"reactions":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"on":{"type":"string","pattern":namePattern1},"when":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["on","do"]}},"procedures":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"$ref":"#/$defs/typeMap"},"returns":{"$ref":"#/$defs/typeMap"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["do"]}},"intents":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"anyOf":[{"type":"string"},{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"in":{"$ref":"#/$defs/expr"},"range":{"type":"object","additionalProperties":false,"properties":{"min":{"$ref":"#/$defs/expr"},"max":{"$ref":"#/$defs/expr"},"step":{"$ref":"#/$defs/expr"}},"required":["min","max"]},"contact":{"$ref":"#/$defs/name"}},"required":["type"]}]}},"gate":{"anyOf":[{"$ref":"#/$defs/expr"},{"type":"array","items":{"$ref":"#/$defs/expr"}}]},"effects":{"type":"array","items":{"$ref":"#/$defs/effect"}},"actor":{"$ref":"#/$defs/name"},"returns":{"$ref":"#/$defs/typeMap"}},"required":["effects","actor"]}},"menus":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"array","items":{"$ref":"#/$defs/name"},"uniqueItems":true}},"flow":{"type":"array","items":{"$ref":"#/$defs/effect"}},"reports":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"fields":{"$ref":"#/$defs/typeMap"},"subject":{"$ref":"#/$defs/name"},"recall":{"const":false}},"required":["fields"]}}}};
const func2 = Object.prototype.hasOwnProperty;
const func0 = equal;
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern3 = new RegExp(namePattern0, "u");
const pattern5 = new RegExp("^[A-Za-z0-9_./-]+$", "u");
const pattern17 = new RegExp(namePattern1, "u");
const schema7 = {"type":"string","pattern":namePattern0};

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(typeof data === "string"){
if(!pattern3.test(data)){
const err0 = {instancePath,schemaPath:"#/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\""};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
}
else {
const err1 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
validate22.errors = vErrors;
return errors === 0;
}

const schema8 = {"type":["string","number","boolean"]};

function validate25(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(((typeof data !== "string") && (!(typeof data == "number"))) && (typeof data !== "boolean")){
const err0 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: schema8.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
validate25.errors = vErrors;
return errors === 0;
}

const schema9 = {"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}};

function validate37(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern3.test(key0)){
const err0 = {instancePath,schemaPath:"#/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key0};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
}
var valid0 = _errs1 === errors;
if(!valid0){
const err1 = {instancePath,schemaPath:"#/propertyNames",keyword:"propertyNames",params:{propertyName: key0},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
}
for(const key1 in data){
if(typeof data[key1] !== "string"){
const err2 = {instancePath:instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
}
}
else {
const err3 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
validate37.errors = vErrors;
return errors === 0;
}

const schema10 = {"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"$ref":"#/$defs/exprMap"}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"$ref":"#/$defs/name"},"n":{"$ref":"#/$defs/expr"},"d":{"$ref":"#/$defs/expr"}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"$ref":"#/$defs/expr"},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"$ref":"#/$defs/name"},"as":{"$ref":"#/$defs/name"},"fields":{"$ref":"#/$defs/exprMap"}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"$ref":"#/$defs/expr"}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"$ref":"#/$defs/expr"},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"$ref":"#/$defs/name"},"in":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"offer":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}},"default":{"$ref":"#/$defs/exprMap"}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":namePattern1},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"$ref":"#/$defs/name"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"subject":{"$ref":"#/$defs/expr"}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]};
const schema11 = {"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}};

function validate42(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern3.test(key0)){
const err0 = {instancePath,schemaPath:"#/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key0};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
}
var valid0 = _errs1 === errors;
if(!valid0){
const err1 = {instancePath,schemaPath:"#/propertyNames",keyword:"propertyNames",params:{propertyName: key0},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
}
for(const key1 in data){
let data0 = data[key1];
if(((typeof data0 !== "string") && (!(typeof data0 == "number"))) && (typeof data0 !== "boolean")){
const err2 = {instancePath:instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/additionalProperties/type",keyword:"type",params:{type: schema11.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
}
}
else {
const err3 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
validate42.errors = vErrors;
return errors === 0;
}

const wrapper0 = {validate: validate41};
const func6 = ucs2length;

function validate41(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
const _errs1 = errors;
let valid0 = false;
const _errs2 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.let === undefined){
const err0 = {instancePath,schemaPath:"#/anyOf/0/required",keyword:"required",params:{missingProperty: "let"},message:"must have required property '"+"let"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
}
var _valid0 = _errs2 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs3 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.roll === undefined){
const err1 = {instancePath,schemaPath:"#/anyOf/1/required",keyword:"required",params:{missingProperty: "roll"},message:"must have required property '"+"roll"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
}
var _valid0 = _errs3 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs4 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.set === undefined){
const err2 = {instancePath,schemaPath:"#/anyOf/2/required",keyword:"required",params:{missingProperty: "set"},message:"must have required property '"+"set"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
}
var _valid0 = _errs4 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs5 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.at === undefined){
const err3 = {instancePath,schemaPath:"#/anyOf/3/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
var _valid0 = _errs5 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs6 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.create === undefined){
const err4 = {instancePath,schemaPath:"#/anyOf/4/required",keyword:"required",params:{missingProperty: "create"},message:"must have required property '"+"create"+"'"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
var _valid0 = _errs6 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs7 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.destroy === undefined){
const err5 = {instancePath,schemaPath:"#/anyOf/5/required",keyword:"required",params:{missingProperty: "destroy"},message:"must have required property '"+"destroy"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
var _valid0 = _errs7 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs8 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.link === undefined){
const err6 = {instancePath,schemaPath:"#/anyOf/6/required",keyword:"required",params:{missingProperty: "link"},message:"must have required property '"+"link"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
}
var _valid0 = _errs8 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs9 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.unlink === undefined){
const err7 = {instancePath,schemaPath:"#/anyOf/7/required",keyword:"required",params:{missingProperty: "unlink"},message:"must have required property '"+"unlink"+"'"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
var _valid0 = _errs9 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs10 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.if === undefined){
const err8 = {instancePath,schemaPath:"#/anyOf/8/required",keyword:"required",params:{missingProperty: "if"},message:"must have required property '"+"if"+"'"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
var _valid0 = _errs10 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs11 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.each === undefined){
const err9 = {instancePath,schemaPath:"#/anyOf/9/required",keyword:"required",params:{missingProperty: "each"},message:"must have required property '"+"each"+"'"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
var _valid0 = _errs11 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs12 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.while === undefined){
const err10 = {instancePath,schemaPath:"#/anyOf/10/required",keyword:"required",params:{missingProperty: "while"},message:"must have required property '"+"while"+"'"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
var _valid0 = _errs12 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs13 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.prompt === undefined){
const err11 = {instancePath,schemaPath:"#/anyOf/11/required",keyword:"required",params:{missingProperty: "prompt"},message:"must have required property '"+"prompt"+"'"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
var _valid0 = _errs13 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs14 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.done === undefined){
const err12 = {instancePath,schemaPath:"#/anyOf/12/required",keyword:"required",params:{missingProperty: "done"},message:"must have required property '"+"done"+"'"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
var _valid0 = _errs14 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs15 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.emit === undefined){
const err13 = {instancePath,schemaPath:"#/anyOf/13/required",keyword:"required",params:{missingProperty: "emit"},message:"must have required property '"+"emit"+"'"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
var _valid0 = _errs15 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs16 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.call === undefined){
const err14 = {instancePath,schemaPath:"#/anyOf/14/required",keyword:"required",params:{missingProperty: "call"},message:"must have required property '"+"call"+"'"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
var _valid0 = _errs16 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs17 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.observe === undefined){
const err15 = {instancePath,schemaPath:"#/anyOf/15/required",keyword:"required",params:{missingProperty: "observe"},message:"must have required property '"+"observe"+"'"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
var _valid0 = _errs17 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs18 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.withdraw === undefined){
const err16 = {instancePath,schemaPath:"#/anyOf/16/required",keyword:"required",params:{missingProperty: "withdraw"},message:"must have required property '"+"withdraw"+"'"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
var _valid0 = _errs18 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs19 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.forget === undefined){
const err17 = {instancePath,schemaPath:"#/anyOf/17/required",keyword:"required",params:{missingProperty: "forget"},message:"must have required property '"+"forget"+"'"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
var _valid0 = _errs19 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs20 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.replaceMemory === undefined){
const err18 = {instancePath,schemaPath:"#/anyOf/18/required",keyword:"required",params:{missingProperty: "replaceMemory"},message:"must have required property '"+"replaceMemory"+"'"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
var _valid0 = _errs20 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs21 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.fabricate === undefined){
const err19 = {instancePath,schemaPath:"#/anyOf/19/required",keyword:"required",params:{missingProperty: "fabricate"},message:"must have required property '"+"fabricate"+"'"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
var _valid0 = _errs21 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs22 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.restoreMemory === undefined){
const err20 = {instancePath,schemaPath:"#/anyOf/20/required",keyword:"required",params:{missingProperty: "restoreMemory"},message:"must have required property '"+"restoreMemory"+"'"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
var _valid0 = _errs22 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs23 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.validate === undefined){
const err21 = {instancePath,schemaPath:"#/anyOf/21/required",keyword:"required",params:{missingProperty: "validate"},message:"must have required property '"+"validate"+"'"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
var _valid0 = _errs23 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs24 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.evaluateEnd === undefined){
const err22 = {instancePath,schemaPath:"#/anyOf/22/required",keyword:"required",params:{missingProperty: "evaluateEnd"},message:"must have required property '"+"evaluateEnd"+"'"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
var _valid0 = _errs24 === errors;
valid0 = valid0 || _valid0;
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
}
if(!valid0){
const err23 = {instancePath,schemaPath:"#/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
else {
errors = _errs1;
if(vErrors !== null){
if(_errs1){
vErrors.length = _errs1;
}
else {
vErrors = null;
}
}
}
const _errs26 = errors;
let valid2 = true;
const _errs27 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if((data.let === undefined) && (missing0 = "let")){
const err24 = {};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
var _valid1 = _errs27 === errors;
errors = _errs26;
if(vErrors !== null){
if(_errs26){
vErrors.length = _errs26;
}
else {
vErrors = null;
}
}
if(_valid1){
const _errs28 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.let === undefined){
const err25 = {instancePath,schemaPath:"#/allOf/0/then/required",keyword:"required",params:{missingProperty: "let"},message:"must have required property '"+"let"+"'"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
for(const key0 in data){
if(!(key0 === "let")){
const err26 = {instancePath,schemaPath:"#/allOf/0/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.let !== undefined){
if(!(validate42(data.let, {instancePath:instancePath+"/let",parentData:data,parentDataProperty:"let",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
const err27 = {instancePath,schemaPath:"#/allOf/0/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
var _valid1 = _errs28 === errors;
valid2 = _valid1;
}
if(!valid2){
const err28 = {instancePath,schemaPath:"#/allOf/0/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
const _errs33 = errors;
let valid4 = true;
const _errs34 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing1;
if((data.roll === undefined) && (missing1 = "roll")){
const err29 = {};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
var _valid2 = _errs34 === errors;
errors = _errs33;
if(vErrors !== null){
if(_errs33){
vErrors.length = _errs33;
}
else {
vErrors = null;
}
}
if(_valid2){
const _errs35 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.roll === undefined){
const err30 = {instancePath,schemaPath:"#/allOf/1/then/required",keyword:"required",params:{missingProperty: "roll"},message:"must have required property '"+"roll"+"'"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
for(const key1 in data){
if(!(key1 === "roll")){
const err31 = {instancePath,schemaPath:"#/allOf/1/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
if(data.roll !== undefined){
let data1 = data.roll;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.as === undefined){
const err32 = {instancePath:instancePath+"/roll",schemaPath:"#/allOf/1/then/properties/roll/required",keyword:"required",params:{missingProperty: "as"},message:"must have required property '"+"as"+"'"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
if(data1.d === undefined){
const err33 = {instancePath:instancePath+"/roll",schemaPath:"#/allOf/1/then/properties/roll/required",keyword:"required",params:{missingProperty: "d"},message:"must have required property '"+"d"+"'"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
for(const key2 in data1){
if(!(((key2 === "as") || (key2 === "n")) || (key2 === "d"))){
const err34 = {instancePath:instancePath+"/roll",schemaPath:"#/allOf/1/then/properties/roll/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
if(data1.as !== undefined){
if(!(validate22(data1.as, {instancePath:instancePath+"/roll/as",parentData:data1,parentDataProperty:"as",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data1.n !== undefined){
if(!(validate25(data1.n, {instancePath:instancePath+"/roll/n",parentData:data1,parentDataProperty:"n",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data1.d !== undefined){
if(!(validate25(data1.d, {instancePath:instancePath+"/roll/d",parentData:data1,parentDataProperty:"d",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err35 = {instancePath:instancePath+"/roll",schemaPath:"#/allOf/1/then/properties/roll/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
}
else {
const err36 = {instancePath,schemaPath:"#/allOf/1/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
var _valid2 = _errs35 === errors;
valid4 = _valid2;
}
if(!valid4){
const err37 = {instancePath,schemaPath:"#/allOf/1/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
const _errs45 = errors;
let valid7 = true;
const _errs46 = errors;
const _errs47 = errors;
const _errs48 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing2;
if((data.at === undefined) && (missing2 = "at")){
const err38 = {};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
}
var valid8 = _errs48 === errors;
if(valid8){
const err39 = {};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
else {
errors = _errs47;
if(vErrors !== null){
if(_errs47){
vErrors.length = _errs47;
}
else {
vErrors = null;
}
}
}
if(errors === _errs46){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing3;
if((data.set === undefined) && (missing3 = "set")){
const err40 = {};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
}
var _valid3 = _errs46 === errors;
errors = _errs45;
if(vErrors !== null){
if(_errs45){
vErrors.length = _errs45;
}
else {
vErrors = null;
}
}
if(_valid3){
const _errs49 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.set === undefined){
const err41 = {instancePath,schemaPath:"#/allOf/2/then/required",keyword:"required",params:{missingProperty: "set"},message:"must have required property '"+"set"+"'"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
for(const key3 in data){
if(!(key3 === "set")){
const err42 = {instancePath,schemaPath:"#/allOf/2/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key3},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
if(data.set !== undefined){
let data5 = data.set;
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
if(Object.keys(data5).length < 1){
const err43 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/2/then/properties/set/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
for(const key4 in data5){
if(!(validate25(data5[key4], {instancePath:instancePath+"/set/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data5,parentDataProperty:key4,rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err44 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/2/then/properties/set/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
}
else {
const err45 = {instancePath,schemaPath:"#/allOf/2/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
var _valid3 = _errs49 === errors;
valid7 = _valid3;
}
if(!valid7){
const err46 = {instancePath,schemaPath:"#/allOf/2/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
const _errs57 = errors;
let valid11 = true;
const _errs58 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing4;
if((data.at === undefined) && (missing4 = "at")){
const err47 = {};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
var _valid4 = _errs58 === errors;
errors = _errs57;
if(vErrors !== null){
if(_errs57){
vErrors.length = _errs57;
}
else {
vErrors = null;
}
}
if(_valid4){
const _errs59 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.at === undefined){
const err48 = {instancePath,schemaPath:"#/allOf/3/then/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
if(data.set === undefined){
const err49 = {instancePath,schemaPath:"#/allOf/3/then/required",keyword:"required",params:{missingProperty: "set"},message:"must have required property '"+"set"+"'"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
for(const key5 in data){
if(!((key5 === "at") || (key5 === "set"))){
const err50 = {instancePath,schemaPath:"#/allOf/3/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
if(data.at !== undefined){
if(!(validate25(data.at, {instancePath:instancePath+"/at",parentData:data,parentDataProperty:"at",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data.set !== undefined){
let data8 = data.set;
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
if(Object.keys(data8).length < 1){
const err51 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/3/then/properties/set/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
for(const key6 in data8){
const _errs65 = errors;
if(typeof key6 === "string"){
if(!pattern3.test(key6)){
const err52 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/3/then/properties/set/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key6};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
var valid13 = _errs65 === errors;
if(!valid13){
const err53 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/3/then/properties/set/propertyNames",keyword:"propertyNames",params:{propertyName: key6},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
for(const key7 in data8){
if(!(validate25(data8[key7], {instancePath:instancePath+"/set/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data8,parentDataProperty:key7,rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err54 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/3/then/properties/set/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
}
}
else {
const err55 = {instancePath,schemaPath:"#/allOf/3/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
var _valid4 = _errs59 === errors;
valid11 = _valid4;
}
if(!valid11){
const err56 = {instancePath,schemaPath:"#/allOf/3/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
const _errs69 = errors;
let valid15 = true;
const _errs70 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing5;
if((data.create === undefined) && (missing5 = "create")){
const err57 = {};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
var _valid5 = _errs70 === errors;
errors = _errs69;
if(vErrors !== null){
if(_errs69){
vErrors.length = _errs69;
}
else {
vErrors = null;
}
}
if(_valid5){
const _errs71 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.create === undefined){
const err58 = {instancePath,schemaPath:"#/allOf/4/then/required",keyword:"required",params:{missingProperty: "create"},message:"must have required property '"+"create"+"'"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
for(const key8 in data){
if(!(key8 === "create")){
const err59 = {instancePath,schemaPath:"#/allOf/4/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key8},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
if(data.create !== undefined){
let data10 = data.create;
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
if(data10.kind === undefined){
const err60 = {instancePath:instancePath+"/create",schemaPath:"#/allOf/4/then/properties/create/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
for(const key9 in data10){
if(!(((key9 === "kind") || (key9 === "as")) || (key9 === "fields"))){
const err61 = {instancePath:instancePath+"/create",schemaPath:"#/allOf/4/then/properties/create/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
if(data10.kind !== undefined){
if(!(validate22(data10.kind, {instancePath:instancePath+"/create/kind",parentData:data10,parentDataProperty:"kind",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data10.as !== undefined){
if(!(validate22(data10.as, {instancePath:instancePath+"/create/as",parentData:data10,parentDataProperty:"as",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data10.fields !== undefined){
if(!(validate42(data10.fields, {instancePath:instancePath+"/create/fields",parentData:data10,parentDataProperty:"fields",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
const err62 = {instancePath:instancePath+"/create",schemaPath:"#/allOf/4/then/properties/create/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
}
}
else {
const err63 = {instancePath,schemaPath:"#/allOf/4/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
var _valid5 = _errs71 === errors;
valid15 = _valid5;
}
if(!valid15){
const err64 = {instancePath,schemaPath:"#/allOf/4/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
const _errs81 = errors;
let valid18 = true;
const _errs82 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing6;
if((data.destroy === undefined) && (missing6 = "destroy")){
const err65 = {};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
}
var _valid6 = _errs82 === errors;
errors = _errs81;
if(vErrors !== null){
if(_errs81){
vErrors.length = _errs81;
}
else {
vErrors = null;
}
}
if(_valid6){
const _errs83 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.destroy === undefined){
const err66 = {instancePath,schemaPath:"#/allOf/5/then/required",keyword:"required",params:{missingProperty: "destroy"},message:"must have required property '"+"destroy"+"'"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
for(const key10 in data){
if(!(key10 === "destroy")){
const err67 = {instancePath,schemaPath:"#/allOf/5/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
}
if(data.destroy !== undefined){
if(!(validate25(data.destroy, {instancePath:instancePath+"/destroy",parentData:data,parentDataProperty:"destroy",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err68 = {instancePath,schemaPath:"#/allOf/5/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
var _valid6 = _errs83 === errors;
valid18 = _valid6;
}
if(!valid18){
const err69 = {instancePath,schemaPath:"#/allOf/5/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
const _errs88 = errors;
let valid20 = true;
const _errs89 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing7;
if((data.link === undefined) && (missing7 = "link")){
const err70 = {};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
var _valid7 = _errs89 === errors;
errors = _errs88;
if(vErrors !== null){
if(_errs88){
vErrors.length = _errs88;
}
else {
vErrors = null;
}
}
if(_valid7){
const _errs90 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.link === undefined){
const err71 = {instancePath,schemaPath:"#/allOf/6/then/required",keyword:"required",params:{missingProperty: "link"},message:"must have required property '"+"link"+"'"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
for(const key11 in data){
if(!(key11 === "link")){
const err72 = {instancePath,schemaPath:"#/allOf/6/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
}
if(data.link !== undefined){
let data15 = data.link;
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
if(data15.rel === undefined){
const err73 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/required",keyword:"required",params:{missingProperty: "rel"},message:"must have required property '"+"rel"+"'"};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
if(data15.from === undefined){
const err74 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err74];
}
else {
vErrors.push(err74);
}
errors++;
}
if(data15.to === undefined){
const err75 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
for(const key12 in data15){
if(!(((key12 === "rel") || (key12 === "from")) || (key12 === "to"))){
const err76 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
}
if(data15.rel !== undefined){
if(!(validate22(data15.rel, {instancePath:instancePath+"/link/rel",parentData:data15,parentDataProperty:"rel",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data15.from !== undefined){
if(!(validate25(data15.from, {instancePath:instancePath+"/link/from",parentData:data15,parentDataProperty:"from",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data15.to !== undefined){
if(!(validate25(data15.to, {instancePath:instancePath+"/link/to",parentData:data15,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err77 = {instancePath:instancePath+"/link",schemaPath:"#/allOf/6/then/properties/link/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
}
}
else {
const err78 = {instancePath,schemaPath:"#/allOf/6/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
var _valid7 = _errs90 === errors;
valid20 = _valid7;
}
if(!valid20){
const err79 = {instancePath,schemaPath:"#/allOf/6/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
const _errs100 = errors;
let valid23 = true;
const _errs101 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing8;
if((data.unlink === undefined) && (missing8 = "unlink")){
const err80 = {};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
var _valid8 = _errs101 === errors;
errors = _errs100;
if(vErrors !== null){
if(_errs100){
vErrors.length = _errs100;
}
else {
vErrors = null;
}
}
if(_valid8){
const _errs102 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.unlink === undefined){
const err81 = {instancePath,schemaPath:"#/allOf/7/then/required",keyword:"required",params:{missingProperty: "unlink"},message:"must have required property '"+"unlink"+"'"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
for(const key13 in data){
if(!(key13 === "unlink")){
const err82 = {instancePath,schemaPath:"#/allOf/7/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key13},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
}
if(data.unlink !== undefined){
let data19 = data.unlink;
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
if(data19.rel === undefined){
const err83 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/required",keyword:"required",params:{missingProperty: "rel"},message:"must have required property '"+"rel"+"'"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
if(data19.from === undefined){
const err84 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
if(data19.to === undefined){
const err85 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
for(const key14 in data19){
if(!(((key14 === "rel") || (key14 === "from")) || (key14 === "to"))){
const err86 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key14},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
if(data19.rel !== undefined){
if(!(validate22(data19.rel, {instancePath:instancePath+"/unlink/rel",parentData:data19,parentDataProperty:"rel",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data19.from !== undefined){
if(!(validate25(data19.from, {instancePath:instancePath+"/unlink/from",parentData:data19,parentDataProperty:"from",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data19.to !== undefined){
if(!(validate25(data19.to, {instancePath:instancePath+"/unlink/to",parentData:data19,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err87 = {instancePath:instancePath+"/unlink",schemaPath:"#/allOf/7/then/properties/unlink/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
}
}
else {
const err88 = {instancePath,schemaPath:"#/allOf/7/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
var _valid8 = _errs102 === errors;
valid23 = _valid8;
}
if(!valid23){
const err89 = {instancePath,schemaPath:"#/allOf/7/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
const _errs112 = errors;
let valid26 = true;
const _errs113 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing9;
if((data.if === undefined) && (missing9 = "if")){
const err90 = {};
if(vErrors === null){
vErrors = [err90];
}
else {
vErrors.push(err90);
}
errors++;
}
}
var _valid9 = _errs113 === errors;
errors = _errs112;
if(vErrors !== null){
if(_errs112){
vErrors.length = _errs112;
}
else {
vErrors = null;
}
}
if(_valid9){
const _errs114 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.if === undefined){
const err91 = {instancePath,schemaPath:"#/allOf/8/then/required",keyword:"required",params:{missingProperty: "if"},message:"must have required property '"+"if"+"'"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
if(data.then === undefined){
const err92 = {instancePath,schemaPath:"#/allOf/8/then/required",keyword:"required",params:{missingProperty: "then"},message:"must have required property '"+"then"+"'"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
for(const key15 in data){
if(!(((key15 === "if") || (key15 === "then")) || (key15 === "else"))){
const err93 = {instancePath,schemaPath:"#/allOf/8/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key15},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
}
if(data.if !== undefined){
if(!(validate25(data.if, {instancePath:instancePath+"/if",parentData:data,parentDataProperty:"if",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data.then !== undefined){
let data24 = data.then;
if(Array.isArray(data24)){
const len0 = data24.length;
for(let i0=0; i0<len0; i0++){
if(!(wrapper0.validate(data24[i0], {instancePath:instancePath+"/then/" + i0,parentData:data24,parentDataProperty:i0,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err94 = {instancePath:instancePath+"/then",schemaPath:"#/allOf/8/then/properties/then/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
}
if(data.else !== undefined){
let data26 = data.else;
if(Array.isArray(data26)){
const len1 = data26.length;
for(let i1=0; i1<len1; i1++){
if(!(wrapper0.validate(data26[i1], {instancePath:instancePath+"/else/" + i1,parentData:data26,parentDataProperty:i1,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err95 = {instancePath:instancePath+"/else",schemaPath:"#/allOf/8/then/properties/else/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
}
}
else {
const err96 = {instancePath,schemaPath:"#/allOf/8/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
var _valid9 = _errs114 === errors;
valid26 = _valid9;
}
if(!valid26){
const err97 = {instancePath,schemaPath:"#/allOf/8/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
const _errs125 = errors;
let valid32 = true;
const _errs126 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing10;
if((data.each === undefined) && (missing10 = "each")){
const err98 = {};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
var _valid10 = _errs126 === errors;
errors = _errs125;
if(vErrors !== null){
if(_errs125){
vErrors.length = _errs125;
}
else {
vErrors = null;
}
}
if(_valid10){
const _errs127 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.each === undefined){
const err99 = {instancePath,schemaPath:"#/allOf/9/then/required",keyword:"required",params:{missingProperty: "each"},message:"must have required property '"+"each"+"'"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
if(data.in === undefined){
const err100 = {instancePath,schemaPath:"#/allOf/9/then/required",keyword:"required",params:{missingProperty: "in"},message:"must have required property '"+"in"+"'"};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
if(data.do === undefined){
const err101 = {instancePath,schemaPath:"#/allOf/9/then/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
for(const key16 in data){
if(!(((key16 === "each") || (key16 === "in")) || (key16 === "do"))){
const err102 = {instancePath,schemaPath:"#/allOf/9/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key16},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
}
if(data.each !== undefined){
if(!(validate22(data.each, {instancePath:instancePath+"/each",parentData:data,parentDataProperty:"each",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data.in !== undefined){
if(!(validate25(data.in, {instancePath:instancePath+"/in",parentData:data,parentDataProperty:"in",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data.do !== undefined){
let data30 = data.do;
if(Array.isArray(data30)){
const len2 = data30.length;
for(let i2=0; i2<len2; i2++){
if(!(wrapper0.validate(data30[i2], {instancePath:instancePath+"/do/" + i2,parentData:data30,parentDataProperty:i2,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err103 = {instancePath:instancePath+"/do",schemaPath:"#/allOf/9/then/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
}
}
else {
const err104 = {instancePath,schemaPath:"#/allOf/9/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
var _valid10 = _errs127 === errors;
valid32 = _valid10;
}
if(!valid32){
const err105 = {instancePath,schemaPath:"#/allOf/9/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
const _errs136 = errors;
let valid36 = true;
const _errs137 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing11;
if((data.while === undefined) && (missing11 = "while")){
const err106 = {};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
}
var _valid11 = _errs137 === errors;
errors = _errs136;
if(vErrors !== null){
if(_errs136){
vErrors.length = _errs136;
}
else {
vErrors = null;
}
}
if(_valid11){
const _errs138 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.while === undefined){
const err107 = {instancePath,schemaPath:"#/allOf/10/then/required",keyword:"required",params:{missingProperty: "while"},message:"must have required property '"+"while"+"'"};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
if(data.do === undefined){
const err108 = {instancePath,schemaPath:"#/allOf/10/then/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
for(const key17 in data){
if(!((key17 === "while") || (key17 === "do"))){
const err109 = {instancePath,schemaPath:"#/allOf/10/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key17},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
}
if(data.while !== undefined){
if(!(validate25(data.while, {instancePath:instancePath+"/while",parentData:data,parentDataProperty:"while",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data.do !== undefined){
let data33 = data.do;
if(Array.isArray(data33)){
const len3 = data33.length;
for(let i3=0; i3<len3; i3++){
if(!(wrapper0.validate(data33[i3], {instancePath:instancePath+"/do/" + i3,parentData:data33,parentDataProperty:i3,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err110 = {instancePath:instancePath+"/do",schemaPath:"#/allOf/10/then/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err110];
}
else {
vErrors.push(err110);
}
errors++;
}
}
}
else {
const err111 = {instancePath,schemaPath:"#/allOf/10/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
var _valid11 = _errs138 === errors;
valid36 = _valid11;
}
if(!valid36){
const err112 = {instancePath,schemaPath:"#/allOf/10/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
const _errs146 = errors;
let valid40 = true;
const _errs147 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing12;
if((data.prompt === undefined) && (missing12 = "prompt")){
const err113 = {};
if(vErrors === null){
vErrors = [err113];
}
else {
vErrors.push(err113);
}
errors++;
}
}
var _valid12 = _errs147 === errors;
errors = _errs146;
if(vErrors !== null){
if(_errs146){
vErrors.length = _errs146;
}
else {
vErrors = null;
}
}
if(_valid12){
const _errs148 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.prompt === undefined){
const err114 = {instancePath,schemaPath:"#/allOf/11/then/required",keyword:"required",params:{missingProperty: "prompt"},message:"must have required property '"+"prompt"+"'"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
for(const key18 in data){
if(!(key18 === "prompt")){
const err115 = {instancePath,schemaPath:"#/allOf/11/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key18},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
}
if(data.prompt !== undefined){
let data35 = data.prompt;
if(data35 && typeof data35 == "object" && !Array.isArray(data35)){
if(data35.agent === undefined){
const err116 = {instancePath:instancePath+"/prompt",schemaPath:"#/allOf/11/then/properties/prompt/required",keyword:"required",params:{missingProperty: "agent"},message:"must have required property '"+"agent"+"'"};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
if(data35.offer === undefined){
const err117 = {instancePath:instancePath+"/prompt",schemaPath:"#/allOf/11/then/properties/prompt/required",keyword:"required",params:{missingProperty: "offer"},message:"must have required property '"+"offer"+"'"};
if(vErrors === null){
vErrors = [err117];
}
else {
vErrors.push(err117);
}
errors++;
}
for(const key19 in data35){
if(!(((((((key19 === "agent") || (key19 === "with")) || (key19 === "offer")) || (key19 === "repeat")) || (key19 === "ifNone")) || (key19 === "as")) || (key19 === "default"))){
const err118 = {instancePath:instancePath+"/prompt",schemaPath:"#/allOf/11/then/properties/prompt/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key19},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err118];
}
else {
vErrors.push(err118);
}
errors++;
}
}
if(data35.agent !== undefined){
if(!(validate25(data35.agent, {instancePath:instancePath+"/prompt/agent",parentData:data35,parentDataProperty:"agent",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data35.with !== undefined){
if(!(validate42(data35.with, {instancePath:instancePath+"/prompt/with",parentData:data35,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
if(data35.offer !== undefined){
let data38 = data35.offer;
if(Array.isArray(data38)){
if(data38.length < 1){
const err119 = {instancePath:instancePath+"/prompt/offer",schemaPath:"#/allOf/11/then/properties/prompt/properties/offer/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err119];
}
else {
vErrors.push(err119);
}
errors++;
}
const len4 = data38.length;
for(let i4=0; i4<len4; i4++){
if(!(validate22(data38[i4], {instancePath:instancePath+"/prompt/offer/" + i4,parentData:data38,parentDataProperty:i4,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
}
else {
const err120 = {instancePath:instancePath+"/prompt/offer",schemaPath:"#/allOf/11/then/properties/prompt/properties/offer/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err120];
}
else {
vErrors.push(err120);
}
errors++;
}
}
if(data35.repeat !== undefined){
if(typeof data35.repeat !== "boolean"){
const err121 = {instancePath:instancePath+"/prompt/repeat",schemaPath:"#/allOf/11/then/properties/prompt/properties/repeat/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err121];
}
else {
vErrors.push(err121);
}
errors++;
}
}
if(data35.ifNone !== undefined){
let data41 = data35.ifNone;
if(Array.isArray(data41)){
const len5 = data41.length;
for(let i5=0; i5<len5; i5++){
if(!(wrapper0.validate(data41[i5], {instancePath:instancePath+"/prompt/ifNone/" + i5,parentData:data41,parentDataProperty:i5,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err122 = {instancePath:instancePath+"/prompt/ifNone",schemaPath:"#/allOf/11/then/properties/prompt/properties/ifNone/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err122];
}
else {
vErrors.push(err122);
}
errors++;
}
}
if(data35.as !== undefined){
let data43 = data35.as;
if(data43 && typeof data43 == "object" && !Array.isArray(data43)){
for(const key20 in data43){
const _errs166 = errors;
if(typeof key20 === "string"){
if(!pattern3.test(key20)){
const err123 = {instancePath:instancePath+"/prompt/as",schemaPath:"#/allOf/11/then/properties/prompt/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key20};
if(vErrors === null){
vErrors = [err123];
}
else {
vErrors.push(err123);
}
errors++;
}
}
var valid47 = _errs166 === errors;
if(!valid47){
const err124 = {instancePath:instancePath+"/prompt/as",schemaPath:"#/allOf/11/then/properties/prompt/properties/as/propertyNames",keyword:"propertyNames",params:{propertyName: key20},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err124];
}
else {
vErrors.push(err124);
}
errors++;
}
}
for(const key21 in data43){
if(!(validate22(data43[key21], {instancePath:instancePath+"/prompt/as/" + key21.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data43,parentDataProperty:key21,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
}
else {
const err125 = {instancePath:instancePath+"/prompt/as",schemaPath:"#/allOf/11/then/properties/prompt/properties/as/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err125];
}
else {
vErrors.push(err125);
}
errors++;
}
}
if(data35.default !== undefined){
if(!(validate42(data35.default, {instancePath:instancePath+"/prompt/default",parentData:data35,parentDataProperty:"default",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
const err126 = {instancePath:instancePath+"/prompt",schemaPath:"#/allOf/11/then/properties/prompt/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err126];
}
else {
vErrors.push(err126);
}
errors++;
}
}
}
else {
const err127 = {instancePath,schemaPath:"#/allOf/11/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err127];
}
else {
vErrors.push(err127);
}
errors++;
}
var _valid12 = _errs148 === errors;
valid40 = _valid12;
}
if(!valid40){
const err128 = {instancePath,schemaPath:"#/allOf/11/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err128];
}
else {
vErrors.push(err128);
}
errors++;
}
const _errs171 = errors;
let valid49 = true;
const _errs172 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing13;
if((data.done === undefined) && (missing13 = "done")){
const err129 = {};
if(vErrors === null){
vErrors = [err129];
}
else {
vErrors.push(err129);
}
errors++;
}
}
var _valid13 = _errs172 === errors;
errors = _errs171;
if(vErrors !== null){
if(_errs171){
vErrors.length = _errs171;
}
else {
vErrors = null;
}
}
if(_valid13){
const _errs173 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.done === undefined){
const err130 = {instancePath,schemaPath:"#/allOf/12/then/required",keyword:"required",params:{missingProperty: "done"},message:"must have required property '"+"done"+"'"};
if(vErrors === null){
vErrors = [err130];
}
else {
vErrors.push(err130);
}
errors++;
}
for(const key22 in data){
if(!(key22 === "done")){
const err131 = {instancePath,schemaPath:"#/allOf/12/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key22},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err131];
}
else {
vErrors.push(err131);
}
errors++;
}
}
if(data.done !== undefined){
if(true !== data.done){
const err132 = {instancePath:instancePath+"/done",schemaPath:"#/allOf/12/then/properties/done/const",keyword:"const",params:{allowedValue: true},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err132];
}
else {
vErrors.push(err132);
}
errors++;
}
}
}
else {
const err133 = {instancePath,schemaPath:"#/allOf/12/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err133];
}
else {
vErrors.push(err133);
}
errors++;
}
var _valid13 = _errs173 === errors;
valid49 = _valid13;
}
if(!valid49){
const err134 = {instancePath,schemaPath:"#/allOf/12/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err134];
}
else {
vErrors.push(err134);
}
errors++;
}
const _errs178 = errors;
let valid51 = true;
const _errs179 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing14;
if((data.emit === undefined) && (missing14 = "emit")){
const err135 = {};
if(vErrors === null){
vErrors = [err135];
}
else {
vErrors.push(err135);
}
errors++;
}
}
var _valid14 = _errs179 === errors;
errors = _errs178;
if(vErrors !== null){
if(_errs178){
vErrors.length = _errs178;
}
else {
vErrors = null;
}
}
if(_valid14){
const _errs180 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.emit === undefined){
const err136 = {instancePath,schemaPath:"#/allOf/13/then/required",keyword:"required",params:{missingProperty: "emit"},message:"must have required property '"+"emit"+"'"};
if(vErrors === null){
vErrors = [err136];
}
else {
vErrors.push(err136);
}
errors++;
}
for(const key23 in data){
if(!(((key23 === "emit") || (key23 === "with")) || (key23 === "as"))){
const err137 = {instancePath,schemaPath:"#/allOf/13/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key23},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err137];
}
else {
vErrors.push(err137);
}
errors++;
}
}
if(data.emit !== undefined){
let data47 = data.emit;
if(typeof data47 === "string"){
if(!pattern17.test(data47)){
const err138 = {instancePath:instancePath+"/emit",schemaPath:"#/allOf/13/then/properties/emit/pattern",keyword:"pattern",params:{pattern: namePattern1},message:"must match pattern \""+namePattern1+"\""};
if(vErrors === null){
vErrors = [err138];
}
else {
vErrors.push(err138);
}
errors++;
}
}
else {
const err139 = {instancePath:instancePath+"/emit",schemaPath:"#/allOf/13/then/properties/emit/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err139];
}
else {
vErrors.push(err139);
}
errors++;
}
}
if(data.with !== undefined){
if(!(validate42(data.with, {instancePath:instancePath+"/with",parentData:data,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
if(data.as !== undefined){
let data49 = data.as;
if(data49 && typeof data49 == "object" && !Array.isArray(data49)){
for(const key24 in data49){
const _errs188 = errors;
if(typeof key24 === "string"){
if(!pattern3.test(key24)){
const err140 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/13/then/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key24};
if(vErrors === null){
vErrors = [err140];
}
else {
vErrors.push(err140);
}
errors++;
}
}
var valid53 = _errs188 === errors;
if(!valid53){
const err141 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/13/then/properties/as/propertyNames",keyword:"propertyNames",params:{propertyName: key24},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err141];
}
else {
vErrors.push(err141);
}
errors++;
}
}
for(const key25 in data49){
if(!(validate22(data49[key25], {instancePath:instancePath+"/as/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data49,parentDataProperty:key25,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
}
else {
const err142 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/13/then/properties/as/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err142];
}
else {
vErrors.push(err142);
}
errors++;
}
}
}
else {
const err143 = {instancePath,schemaPath:"#/allOf/13/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err143];
}
else {
vErrors.push(err143);
}
errors++;
}
var _valid14 = _errs180 === errors;
valid51 = _valid14;
}
if(!valid51){
const err144 = {instancePath,schemaPath:"#/allOf/13/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err144];
}
else {
vErrors.push(err144);
}
errors++;
}
const _errs192 = errors;
let valid55 = true;
const _errs193 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing15;
if((data.call === undefined) && (missing15 = "call")){
const err145 = {};
if(vErrors === null){
vErrors = [err145];
}
else {
vErrors.push(err145);
}
errors++;
}
}
var _valid15 = _errs193 === errors;
errors = _errs192;
if(vErrors !== null){
if(_errs192){
vErrors.length = _errs192;
}
else {
vErrors = null;
}
}
if(_valid15){
const _errs194 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.call === undefined){
const err146 = {instancePath,schemaPath:"#/allOf/14/then/required",keyword:"required",params:{missingProperty: "call"},message:"must have required property '"+"call"+"'"};
if(vErrors === null){
vErrors = [err146];
}
else {
vErrors.push(err146);
}
errors++;
}
for(const key26 in data){
if(!(((key26 === "call") || (key26 === "with")) || (key26 === "as"))){
const err147 = {instancePath,schemaPath:"#/allOf/14/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key26},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err147];
}
else {
vErrors.push(err147);
}
errors++;
}
}
if(data.call !== undefined){
if(!(validate22(data.call, {instancePath:instancePath+"/call",parentData:data,parentDataProperty:"call",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data.with !== undefined){
if(!(validate42(data.with, {instancePath:instancePath+"/with",parentData:data,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
if(data.as !== undefined){
let data53 = data.as;
if(data53 && typeof data53 == "object" && !Array.isArray(data53)){
for(const key27 in data53){
const _errs201 = errors;
if(typeof key27 === "string"){
if(!pattern3.test(key27)){
const err148 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/14/then/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key27};
if(vErrors === null){
vErrors = [err148];
}
else {
vErrors.push(err148);
}
errors++;
}
}
var valid57 = _errs201 === errors;
if(!valid57){
const err149 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/14/then/properties/as/propertyNames",keyword:"propertyNames",params:{propertyName: key27},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err149];
}
else {
vErrors.push(err149);
}
errors++;
}
}
for(const key28 in data53){
if(!(validate22(data53[key28], {instancePath:instancePath+"/as/" + key28.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data53,parentDataProperty:key28,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
}
else {
const err150 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/14/then/properties/as/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err150];
}
else {
vErrors.push(err150);
}
errors++;
}
}
}
else {
const err151 = {instancePath,schemaPath:"#/allOf/14/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err151];
}
else {
vErrors.push(err151);
}
errors++;
}
var _valid15 = _errs194 === errors;
valid55 = _valid15;
}
if(!valid55){
const err152 = {instancePath,schemaPath:"#/allOf/14/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err152];
}
else {
vErrors.push(err152);
}
errors++;
}
const _errs205 = errors;
let valid59 = true;
const _errs206 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing16;
if((data.observe === undefined) && (missing16 = "observe")){
const err153 = {};
if(vErrors === null){
vErrors = [err153];
}
else {
vErrors.push(err153);
}
errors++;
}
}
var _valid16 = _errs206 === errors;
errors = _errs205;
if(vErrors !== null){
if(_errs205){
vErrors.length = _errs205;
}
else {
vErrors = null;
}
}
if(_valid16){
const _errs207 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.observe === undefined){
const err154 = {instancePath,schemaPath:"#/allOf/15/then/required",keyword:"required",params:{missingProperty: "observe"},message:"must have required property '"+"observe"+"'"};
if(vErrors === null){
vErrors = [err154];
}
else {
vErrors.push(err154);
}
errors++;
}
for(const key29 in data){
if(!(key29 === "observe")){
const err155 = {instancePath,schemaPath:"#/allOf/15/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key29},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err155];
}
else {
vErrors.push(err155);
}
errors++;
}
}
if(data.observe !== undefined){
let data55 = data.observe;
if(data55 && typeof data55 == "object" && !Array.isArray(data55)){
if(data55.to === undefined){
const err156 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err156];
}
else {
vErrors.push(err156);
}
errors++;
}
if(data55.report === undefined){
const err157 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err157];
}
else {
vErrors.push(err157);
}
errors++;
}
if(data55.key === undefined){
const err158 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/required",keyword:"required",params:{missingProperty: "key"},message:"must have required property '"+"key"+"'"};
if(vErrors === null){
vErrors = [err158];
}
else {
vErrors.push(err158);
}
errors++;
}
if(data55.with === undefined){
const err159 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/required",keyword:"required",params:{missingProperty: "with"},message:"must have required property '"+"with"+"'"};
if(vErrors === null){
vErrors = [err159];
}
else {
vErrors.push(err159);
}
errors++;
}
for(const key30 in data55){
if(!(((((key30 === "to") || (key30 === "report")) || (key30 === "key")) || (key30 === "with")) || (key30 === "subject"))){
const err160 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key30},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err160];
}
else {
vErrors.push(err160);
}
errors++;
}
}
if(data55.to !== undefined){
if(!(validate25(data55.to, {instancePath:instancePath+"/observe/to",parentData:data55,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data55.report !== undefined){
if(!(validate22(data55.report, {instancePath:instancePath+"/observe/report",parentData:data55,parentDataProperty:"report",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data55.key !== undefined){
if(!(validate25(data55.key, {instancePath:instancePath+"/observe/key",parentData:data55,parentDataProperty:"key",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data55.with !== undefined){
if(!(validate42(data55.with, {instancePath:instancePath+"/observe/with",parentData:data55,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
if(data55.subject !== undefined){
if(!(validate25(data55.subject, {instancePath:instancePath+"/observe/subject",parentData:data55,parentDataProperty:"subject",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err161 = {instancePath:instancePath+"/observe",schemaPath:"#/allOf/15/then/properties/observe/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err161];
}
else {
vErrors.push(err161);
}
errors++;
}
}
}
else {
const err162 = {instancePath,schemaPath:"#/allOf/15/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err162];
}
else {
vErrors.push(err162);
}
errors++;
}
var _valid16 = _errs207 === errors;
valid59 = _valid16;
}
if(!valid59){
const err163 = {instancePath,schemaPath:"#/allOf/15/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err163];
}
else {
vErrors.push(err163);
}
errors++;
}
const _errs219 = errors;
let valid62 = true;
const _errs220 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing17;
if((data.withdraw === undefined) && (missing17 = "withdraw")){
const err164 = {};
if(vErrors === null){
vErrors = [err164];
}
else {
vErrors.push(err164);
}
errors++;
}
}
var _valid17 = _errs220 === errors;
errors = _errs219;
if(vErrors !== null){
if(_errs219){
vErrors.length = _errs219;
}
else {
vErrors = null;
}
}
if(_valid17){
const _errs221 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.withdraw === undefined){
const err165 = {instancePath,schemaPath:"#/allOf/16/then/required",keyword:"required",params:{missingProperty: "withdraw"},message:"must have required property '"+"withdraw"+"'"};
if(vErrors === null){
vErrors = [err165];
}
else {
vErrors.push(err165);
}
errors++;
}
for(const key31 in data){
if(!(key31 === "withdraw")){
const err166 = {instancePath,schemaPath:"#/allOf/16/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key31},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err166];
}
else {
vErrors.push(err166);
}
errors++;
}
}
if(data.withdraw !== undefined){
let data61 = data.withdraw;
if(data61 && typeof data61 == "object" && !Array.isArray(data61)){
if(data61.to === undefined){
const err167 = {instancePath:instancePath+"/withdraw",schemaPath:"#/allOf/16/then/properties/withdraw/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err167];
}
else {
vErrors.push(err167);
}
errors++;
}
if(data61.report === undefined){
const err168 = {instancePath:instancePath+"/withdraw",schemaPath:"#/allOf/16/then/properties/withdraw/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err168];
}
else {
vErrors.push(err168);
}
errors++;
}
for(const key32 in data61){
if(!(((key32 === "to") || (key32 === "report")) || (key32 === "key"))){
const err169 = {instancePath:instancePath+"/withdraw",schemaPath:"#/allOf/16/then/properties/withdraw/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key32},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err169];
}
else {
vErrors.push(err169);
}
errors++;
}
}
if(data61.to !== undefined){
if(!(validate25(data61.to, {instancePath:instancePath+"/withdraw/to",parentData:data61,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data61.report !== undefined){
if(!(validate22(data61.report, {instancePath:instancePath+"/withdraw/report",parentData:data61,parentDataProperty:"report",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data61.key !== undefined){
if(!(validate25(data61.key, {instancePath:instancePath+"/withdraw/key",parentData:data61,parentDataProperty:"key",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err170 = {instancePath:instancePath+"/withdraw",schemaPath:"#/allOf/16/then/properties/withdraw/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err170];
}
else {
vErrors.push(err170);
}
errors++;
}
}
}
else {
const err171 = {instancePath,schemaPath:"#/allOf/16/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err171];
}
else {
vErrors.push(err171);
}
errors++;
}
var _valid17 = _errs221 === errors;
valid62 = _valid17;
}
if(!valid62){
const err172 = {instancePath,schemaPath:"#/allOf/16/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err172];
}
else {
vErrors.push(err172);
}
errors++;
}
const _errs231 = errors;
let valid65 = true;
const _errs232 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing18;
if((data.forget === undefined) && (missing18 = "forget")){
const err173 = {};
if(vErrors === null){
vErrors = [err173];
}
else {
vErrors.push(err173);
}
errors++;
}
}
var _valid18 = _errs232 === errors;
errors = _errs231;
if(vErrors !== null){
if(_errs231){
vErrors.length = _errs231;
}
else {
vErrors = null;
}
}
if(_valid18){
const _errs233 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.forget === undefined){
const err174 = {instancePath,schemaPath:"#/allOf/17/then/required",keyword:"required",params:{missingProperty: "forget"},message:"must have required property '"+"forget"+"'"};
if(vErrors === null){
vErrors = [err174];
}
else {
vErrors.push(err174);
}
errors++;
}
for(const key33 in data){
if(!(key33 === "forget")){
const err175 = {instancePath,schemaPath:"#/allOf/17/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key33},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err175];
}
else {
vErrors.push(err175);
}
errors++;
}
}
if(data.forget !== undefined){
let data65 = data.forget;
if(data65 && typeof data65 == "object" && !Array.isArray(data65)){
if(data65.to === undefined){
const err176 = {instancePath:instancePath+"/forget",schemaPath:"#/allOf/17/then/properties/forget/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err176];
}
else {
vErrors.push(err176);
}
errors++;
}
if(data65.report === undefined){
const err177 = {instancePath:instancePath+"/forget",schemaPath:"#/allOf/17/then/properties/forget/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err177];
}
else {
vErrors.push(err177);
}
errors++;
}
for(const key34 in data65){
if(!(((key34 === "to") || (key34 === "report")) || (key34 === "key"))){
const err178 = {instancePath:instancePath+"/forget",schemaPath:"#/allOf/17/then/properties/forget/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key34},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err178];
}
else {
vErrors.push(err178);
}
errors++;
}
}
if(data65.to !== undefined){
if(!(validate25(data65.to, {instancePath:instancePath+"/forget/to",parentData:data65,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data65.report !== undefined){
if(!(validate22(data65.report, {instancePath:instancePath+"/forget/report",parentData:data65,parentDataProperty:"report",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data65.key !== undefined){
if(!(validate25(data65.key, {instancePath:instancePath+"/forget/key",parentData:data65,parentDataProperty:"key",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err179 = {instancePath:instancePath+"/forget",schemaPath:"#/allOf/17/then/properties/forget/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err179];
}
else {
vErrors.push(err179);
}
errors++;
}
}
}
else {
const err180 = {instancePath,schemaPath:"#/allOf/17/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err180];
}
else {
vErrors.push(err180);
}
errors++;
}
var _valid18 = _errs233 === errors;
valid65 = _valid18;
}
if(!valid65){
const err181 = {instancePath,schemaPath:"#/allOf/17/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err181];
}
else {
vErrors.push(err181);
}
errors++;
}
const _errs243 = errors;
let valid68 = true;
const _errs244 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing19;
if((data.replaceMemory === undefined) && (missing19 = "replaceMemory")){
const err182 = {};
if(vErrors === null){
vErrors = [err182];
}
else {
vErrors.push(err182);
}
errors++;
}
}
var _valid19 = _errs244 === errors;
errors = _errs243;
if(vErrors !== null){
if(_errs243){
vErrors.length = _errs243;
}
else {
vErrors = null;
}
}
if(_valid19){
const _errs245 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.replaceMemory === undefined){
const err183 = {instancePath,schemaPath:"#/allOf/18/then/required",keyword:"required",params:{missingProperty: "replaceMemory"},message:"must have required property '"+"replaceMemory"+"'"};
if(vErrors === null){
vErrors = [err183];
}
else {
vErrors.push(err183);
}
errors++;
}
for(const key35 in data){
if(!(key35 === "replaceMemory")){
const err184 = {instancePath,schemaPath:"#/allOf/18/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key35},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err184];
}
else {
vErrors.push(err184);
}
errors++;
}
}
if(data.replaceMemory !== undefined){
let data69 = data.replaceMemory;
if(data69 && typeof data69 == "object" && !Array.isArray(data69)){
if(data69.to === undefined){
const err185 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err185];
}
else {
vErrors.push(err185);
}
errors++;
}
if(data69.report === undefined){
const err186 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err186];
}
else {
vErrors.push(err186);
}
errors++;
}
if(data69.key === undefined){
const err187 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/required",keyword:"required",params:{missingProperty: "key"},message:"must have required property '"+"key"+"'"};
if(vErrors === null){
vErrors = [err187];
}
else {
vErrors.push(err187);
}
errors++;
}
if(data69.with === undefined){
const err188 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/required",keyword:"required",params:{missingProperty: "with"},message:"must have required property '"+"with"+"'"};
if(vErrors === null){
vErrors = [err188];
}
else {
vErrors.push(err188);
}
errors++;
}
for(const key36 in data69){
if(!((((key36 === "to") || (key36 === "report")) || (key36 === "key")) || (key36 === "with"))){
const err189 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key36},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err189];
}
else {
vErrors.push(err189);
}
errors++;
}
}
if(data69.to !== undefined){
if(!(validate25(data69.to, {instancePath:instancePath+"/replaceMemory/to",parentData:data69,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data69.report !== undefined){
if(!(validate22(data69.report, {instancePath:instancePath+"/replaceMemory/report",parentData:data69,parentDataProperty:"report",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data69.key !== undefined){
if(!(validate25(data69.key, {instancePath:instancePath+"/replaceMemory/key",parentData:data69,parentDataProperty:"key",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data69.with !== undefined){
if(!(validate42(data69.with, {instancePath:instancePath+"/replaceMemory/with",parentData:data69,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
const err190 = {instancePath:instancePath+"/replaceMemory",schemaPath:"#/allOf/18/then/properties/replaceMemory/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err190];
}
else {
vErrors.push(err190);
}
errors++;
}
}
}
else {
const err191 = {instancePath,schemaPath:"#/allOf/18/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err191];
}
else {
vErrors.push(err191);
}
errors++;
}
var _valid19 = _errs245 === errors;
valid68 = _valid19;
}
if(!valid68){
const err192 = {instancePath,schemaPath:"#/allOf/18/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err192];
}
else {
vErrors.push(err192);
}
errors++;
}
const _errs256 = errors;
let valid71 = true;
const _errs257 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing20;
if((data.fabricate === undefined) && (missing20 = "fabricate")){
const err193 = {};
if(vErrors === null){
vErrors = [err193];
}
else {
vErrors.push(err193);
}
errors++;
}
}
var _valid20 = _errs257 === errors;
errors = _errs256;
if(vErrors !== null){
if(_errs256){
vErrors.length = _errs256;
}
else {
vErrors = null;
}
}
if(_valid20){
const _errs258 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.fabricate === undefined){
const err194 = {instancePath,schemaPath:"#/allOf/19/then/required",keyword:"required",params:{missingProperty: "fabricate"},message:"must have required property '"+"fabricate"+"'"};
if(vErrors === null){
vErrors = [err194];
}
else {
vErrors.push(err194);
}
errors++;
}
for(const key37 in data){
if(!(key37 === "fabricate")){
const err195 = {instancePath,schemaPath:"#/allOf/19/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key37},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err195];
}
else {
vErrors.push(err195);
}
errors++;
}
}
if(data.fabricate !== undefined){
let data74 = data.fabricate;
if(data74 && typeof data74 == "object" && !Array.isArray(data74)){
if(data74.to === undefined){
const err196 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err196];
}
else {
vErrors.push(err196);
}
errors++;
}
if(data74.report === undefined){
const err197 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err197];
}
else {
vErrors.push(err197);
}
errors++;
}
if(data74.key === undefined){
const err198 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/required",keyword:"required",params:{missingProperty: "key"},message:"must have required property '"+"key"+"'"};
if(vErrors === null){
vErrors = [err198];
}
else {
vErrors.push(err198);
}
errors++;
}
if(data74.with === undefined){
const err199 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/required",keyword:"required",params:{missingProperty: "with"},message:"must have required property '"+"with"+"'"};
if(vErrors === null){
vErrors = [err199];
}
else {
vErrors.push(err199);
}
errors++;
}
for(const key38 in data74){
if(!((((key38 === "to") || (key38 === "report")) || (key38 === "key")) || (key38 === "with"))){
const err200 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key38},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err200];
}
else {
vErrors.push(err200);
}
errors++;
}
}
if(data74.to !== undefined){
if(!(validate25(data74.to, {instancePath:instancePath+"/fabricate/to",parentData:data74,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data74.report !== undefined){
if(!(validate22(data74.report, {instancePath:instancePath+"/fabricate/report",parentData:data74,parentDataProperty:"report",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data74.key !== undefined){
if(!(validate25(data74.key, {instancePath:instancePath+"/fabricate/key",parentData:data74,parentDataProperty:"key",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data74.with !== undefined){
if(!(validate42(data74.with, {instancePath:instancePath+"/fabricate/with",parentData:data74,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
const err201 = {instancePath:instancePath+"/fabricate",schemaPath:"#/allOf/19/then/properties/fabricate/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err201];
}
else {
vErrors.push(err201);
}
errors++;
}
}
}
else {
const err202 = {instancePath,schemaPath:"#/allOf/19/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err202];
}
else {
vErrors.push(err202);
}
errors++;
}
var _valid20 = _errs258 === errors;
valid71 = _valid20;
}
if(!valid71){
const err203 = {instancePath,schemaPath:"#/allOf/19/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err203];
}
else {
vErrors.push(err203);
}
errors++;
}
const _errs269 = errors;
let valid74 = true;
const _errs270 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing21;
if((data.restoreMemory === undefined) && (missing21 = "restoreMemory")){
const err204 = {};
if(vErrors === null){
vErrors = [err204];
}
else {
vErrors.push(err204);
}
errors++;
}
}
var _valid21 = _errs270 === errors;
errors = _errs269;
if(vErrors !== null){
if(_errs269){
vErrors.length = _errs269;
}
else {
vErrors = null;
}
}
if(_valid21){
const _errs271 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.restoreMemory === undefined){
const err205 = {instancePath,schemaPath:"#/allOf/20/then/required",keyword:"required",params:{missingProperty: "restoreMemory"},message:"must have required property '"+"restoreMemory"+"'"};
if(vErrors === null){
vErrors = [err205];
}
else {
vErrors.push(err205);
}
errors++;
}
for(const key39 in data){
if(!(key39 === "restoreMemory")){
const err206 = {instancePath,schemaPath:"#/allOf/20/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key39},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err206];
}
else {
vErrors.push(err206);
}
errors++;
}
}
if(data.restoreMemory !== undefined){
let data79 = data.restoreMemory;
if(data79 && typeof data79 == "object" && !Array.isArray(data79)){
if(data79.to === undefined){
const err207 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err207];
}
else {
vErrors.push(err207);
}
errors++;
}
if(data79.report === undefined){
const err208 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/required",keyword:"required",params:{missingProperty: "report"},message:"must have required property '"+"report"+"'"};
if(vErrors === null){
vErrors = [err208];
}
else {
vErrors.push(err208);
}
errors++;
}
if(data79.key === undefined){
const err209 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/required",keyword:"required",params:{missingProperty: "key"},message:"must have required property '"+"key"+"'"};
if(vErrors === null){
vErrors = [err209];
}
else {
vErrors.push(err209);
}
errors++;
}
for(const key40 in data79){
if(!(((key40 === "to") || (key40 === "report")) || (key40 === "key"))){
const err210 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key40},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err210];
}
else {
vErrors.push(err210);
}
errors++;
}
}
if(data79.to !== undefined){
if(!(validate25(data79.to, {instancePath:instancePath+"/restoreMemory/to",parentData:data79,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data79.report !== undefined){
if(!(validate22(data79.report, {instancePath:instancePath+"/restoreMemory/report",parentData:data79,parentDataProperty:"report",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data79.key !== undefined){
if(!(validate25(data79.key, {instancePath:instancePath+"/restoreMemory/key",parentData:data79,parentDataProperty:"key",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err211 = {instancePath:instancePath+"/restoreMemory",schemaPath:"#/allOf/20/then/properties/restoreMemory/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err211];
}
else {
vErrors.push(err211);
}
errors++;
}
}
}
else {
const err212 = {instancePath,schemaPath:"#/allOf/20/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err212];
}
else {
vErrors.push(err212);
}
errors++;
}
var _valid21 = _errs271 === errors;
valid74 = _valid21;
}
if(!valid74){
const err213 = {instancePath,schemaPath:"#/allOf/20/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err213];
}
else {
vErrors.push(err213);
}
errors++;
}
const _errs281 = errors;
let valid77 = true;
const _errs282 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing22;
if((data.validate === undefined) && (missing22 = "validate")){
const err214 = {};
if(vErrors === null){
vErrors = [err214];
}
else {
vErrors.push(err214);
}
errors++;
}
}
var _valid22 = _errs282 === errors;
errors = _errs281;
if(vErrors !== null){
if(_errs281){
vErrors.length = _errs281;
}
else {
vErrors = null;
}
}
if(_valid22){
const _errs283 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.validate === undefined){
const err215 = {instancePath,schemaPath:"#/allOf/21/then/required",keyword:"required",params:{missingProperty: "validate"},message:"must have required property '"+"validate"+"'"};
if(vErrors === null){
vErrors = [err215];
}
else {
vErrors.push(err215);
}
errors++;
}
for(const key41 in data){
if(!(key41 === "validate")){
const err216 = {instancePath,schemaPath:"#/allOf/21/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key41},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err216];
}
else {
vErrors.push(err216);
}
errors++;
}
}
if(data.validate !== undefined){
if(true !== data.validate){
const err217 = {instancePath:instancePath+"/validate",schemaPath:"#/allOf/21/then/properties/validate/const",keyword:"const",params:{allowedValue: true},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err217];
}
else {
vErrors.push(err217);
}
errors++;
}
}
}
else {
const err218 = {instancePath,schemaPath:"#/allOf/21/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err218];
}
else {
vErrors.push(err218);
}
errors++;
}
var _valid22 = _errs283 === errors;
valid77 = _valid22;
}
if(!valid77){
const err219 = {instancePath,schemaPath:"#/allOf/21/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err219];
}
else {
vErrors.push(err219);
}
errors++;
}
const _errs288 = errors;
let valid79 = true;
const _errs289 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing23;
if((data.evaluateEnd === undefined) && (missing23 = "evaluateEnd")){
const err220 = {};
if(vErrors === null){
vErrors = [err220];
}
else {
vErrors.push(err220);
}
errors++;
}
}
var _valid23 = _errs289 === errors;
errors = _errs288;
if(vErrors !== null){
if(_errs288){
vErrors.length = _errs288;
}
else {
vErrors = null;
}
}
if(_valid23){
const _errs290 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.evaluateEnd === undefined){
const err221 = {instancePath,schemaPath:"#/allOf/22/then/required",keyword:"required",params:{missingProperty: "evaluateEnd"},message:"must have required property '"+"evaluateEnd"+"'"};
if(vErrors === null){
vErrors = [err221];
}
else {
vErrors.push(err221);
}
errors++;
}
for(const key42 in data){
if(!(key42 === "evaluateEnd")){
const err222 = {instancePath,schemaPath:"#/allOf/22/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key42},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err222];
}
else {
vErrors.push(err222);
}
errors++;
}
}
if(data.evaluateEnd !== undefined){
let data84 = data.evaluateEnd;
if(typeof data84 === "string"){
if(func6(data84) < 1){
const err223 = {instancePath:instancePath+"/evaluateEnd",schemaPath:"#/allOf/22/then/properties/evaluateEnd/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err223];
}
else {
vErrors.push(err223);
}
errors++;
}
}
else {
const err224 = {instancePath:instancePath+"/evaluateEnd",schemaPath:"#/allOf/22/then/properties/evaluateEnd/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err224];
}
else {
vErrors.push(err224);
}
errors++;
}
}
}
else {
const err225 = {instancePath,schemaPath:"#/allOf/22/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err225];
}
else {
vErrors.push(err225);
}
errors++;
}
var _valid23 = _errs290 === errors;
valid79 = _valid23;
}
if(!valid79){
const err226 = {instancePath,schemaPath:"#/allOf/22/if",keyword:"if",params:{failingKeyword: "then"},message:"must match \"then\" schema"};
if(vErrors === null){
vErrors = [err226];
}
else {
vErrors.push(err226);
}
errors++;
}
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key43 in data){
if(!(func2.call(schema10.properties, key43))){
const err227 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key43},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err227];
}
else {
vErrors.push(err227);
}
errors++;
}
}
}
else {
const err228 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err228];
}
else {
vErrors.push(err228);
}
errors++;
}
validate41.errors = vErrors;
return errors === 0;
}


function validate21(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "format"},message:"must have required property '"+"format"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.ruleset === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "ruleset"},message:"must have required property '"+"ruleset"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
for(const key0 in data){
if(!(func2.call(schema6.properties, key0))){
const err2 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err3 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
if(data.ruleset !== undefined){
let data1 = data.ruleset;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err4 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
if(data1.version === undefined){
const err5 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
for(const key1 in data1){
if(!(((key1 === "id") || (key1 === "version")) || (key1 === "title"))){
const err6 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
const err7 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
else {
const err8 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
if(data1.version !== undefined){
let data3 = data1.version;
if(typeof data3 === "string"){
if(!pattern1.test(data3)){
const err9 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
else {
const err10 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err11 = {instancePath:instancePath+"/ruleset/title",schemaPath:"#/properties/ruleset/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
}
else {
const err12 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
if(data.open !== undefined){
let data5 = data.open;
if(Array.isArray(data5)){
const len0 = data5.length;
for(let i0=0; i0<len0; i0++){
if(typeof data5[i0] !== "string"){
const err13 = {instancePath:instancePath+"/open/" + i0,schemaPath:"#/properties/open/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
}
else {
const err14 = {instancePath:instancePath+"/open",schemaPath:"#/properties/open/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data.modules !== undefined){
let data7 = data.modules;
if(Array.isArray(data7)){
const len1 = data7.length;
for(let i1=0; i1<len1; i1++){
let data8 = data7[i1];
if(typeof data8 === "string"){
if(!pattern0.test(data8)){
const err15 = {instancePath:instancePath+"/modules/" + i1,schemaPath:"#/properties/modules/items/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
else {
const err16 = {instancePath:instancePath+"/modules/" + i1,schemaPath:"#/properties/modules/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
let i2 = data7.length;
let j0;
if(i2 > 1){
const indices0 = {};
for(;i2--;){
let item0 = data7[i2];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j0 = indices0[item0];
const err17 = {instancePath:instancePath+"/modules",schemaPath:"#/properties/modules/uniqueItems",keyword:"uniqueItems",params:{i: i2, j: j0},message:"must NOT have duplicate items (items ## "+j0+" and "+i2+" are identical)"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
break;
}
indices0[item0] = i2;
}
}
}
else {
const err18 = {instancePath:instancePath+"/modules",schemaPath:"#/properties/modules/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
if(data.uses !== undefined){
let data9 = data.uses;
if(Array.isArray(data9)){
const len2 = data9.length;
for(let i3=0; i3<len2; i3++){
let data10 = data9[i3];
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
if(data10.pattern === undefined){
const err19 = {instancePath:instancePath+"/uses/" + i3,schemaPath:"#/properties/uses/items/required",keyword:"required",params:{missingProperty: "pattern"},message:"must have required property '"+"pattern"+"'"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
for(const key2 in data10){
if(!((key2 === "pattern") || (key2 === "with"))){
const err20 = {instancePath:instancePath+"/uses/" + i3,schemaPath:"#/properties/uses/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
if(data10.pattern !== undefined){
if(!(validate22(data10.pattern, {instancePath:instancePath+"/uses/" + i3+"/pattern",parentData:data10,parentDataProperty:"pattern",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data10.with !== undefined){
let data12 = data10.with;
if(!(data12 && typeof data12 == "object" && !Array.isArray(data12))){
const err21 = {instancePath:instancePath+"/uses/" + i3+"/with",schemaPath:"#/properties/uses/items/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
}
else {
const err22 = {instancePath:instancePath+"/uses/" + i3,schemaPath:"#/properties/uses/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
}
else {
const err23 = {instancePath:instancePath+"/uses",schemaPath:"#/properties/uses/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
if(data.seats !== undefined){
let data13 = data.seats;
if(Array.isArray(data13)){
if(data13.length < 1){
const err24 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
const len3 = data13.length;
for(let i4=0; i4<len3; i4++){
if(!(validate22(data13[i4], {instancePath:instancePath+"/seats/" + i4,parentData:data13,parentDataProperty:i4,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
let i5 = data13.length;
let j1;
if(i5 > 1){
outer0:
for(;i5--;){
for(j1 = i5; j1--;){
if(func0(data13[i5], data13[j1])){
const err25 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/uniqueItems",keyword:"uniqueItems",params:{i: i5, j: j1},message:"must NOT have duplicate items (items ## "+j1+" and "+i5+" are identical)"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
break outer0;
}
}
}
}
}
else {
const err26 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.enums !== undefined){
let data15 = data.enums;
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
for(const key3 in data15){
const _errs33 = errors;
if(typeof key3 === "string"){
if(!pattern3.test(key3)){
const err27 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
var valid13 = _errs33 === errors;
if(!valid13){
const err28 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/propertyNames",keyword:"propertyNames",params:{propertyName: key3},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
for(const key4 in data15){
let data16 = data15[key4];
if(Array.isArray(data16)){
if(data16.length < 1){
const err29 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
const len4 = data16.length;
for(let i6=0; i6<len4; i6++){
let data17 = data16[i6];
if(typeof data17 === "string"){
if(!pattern5.test(data17)){
const err30 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i6,schemaPath:"#/properties/enums/additionalProperties/items/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9_./-]+$"},message:"must match pattern \""+"^[A-Za-z0-9_./-]+$"+"\""};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
else {
const err31 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i6,schemaPath:"#/properties/enums/additionalProperties/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
let i7 = data16.length;
let j2;
if(i7 > 1){
const indices1 = {};
for(;i7--;){
let item1 = data16[i7];
if(typeof item1 !== "string"){
continue;
}
if(typeof indices1[item1] == "number"){
j2 = indices1[item1];
const err32 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/uniqueItems",keyword:"uniqueItems",params:{i: i7, j: j2},message:"must NOT have duplicate items (items ## "+j2+" and "+i7+" are identical)"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
break;
}
indices1[item1] = i7;
}
}
}
else {
const err33 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
}
else {
const err34 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
if(data.tables !== undefined){
let data18 = data.tables;
if(data18 && typeof data18 == "object" && !Array.isArray(data18)){
for(const key5 in data18){
const _errs41 = errors;
if(typeof key5 === "string"){
if(!pattern3.test(key5)){
const err35 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key5};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
var valid18 = _errs41 === errors;
if(!valid18){
const err36 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/propertyNames",keyword:"propertyNames",params:{propertyName: key5},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
}
}
else {
const err37 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
if(data.space !== undefined){
let data19 = data.space;
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
if(data19.grid === undefined){
const err38 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "grid"},message:"must have required property '"+"grid"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
for(const key6 in data19){
if(!(func2.call(schema6.properties.space.properties, key6))){
const err39 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
if(data19.grid !== undefined){
let data20 = data19.grid;
if(!((data20 === "square") || (data20 === "none"))){
const err40 = {instancePath:instancePath+"/space/grid",schemaPath:"#/properties/space/properties/grid/enum",keyword:"enum",params:{allowedValues: schema6.properties.space.properties.grid.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data19.adjacency !== undefined){
let data21 = data19.adjacency;
if(!((data21 === 4) || (data21 === 8))){
const err41 = {instancePath:instancePath+"/space/adjacency",schemaPath:"#/properties/space/properties/adjacency/enum",keyword:"enum",params:{allowedValues: schema6.properties.space.properties.adjacency.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data19.corners !== undefined){
let data22 = data19.corners;
if(!((data22 === "open") || (data22 === "closed"))){
const err42 = {instancePath:instancePath+"/space/corners",schemaPath:"#/properties/space/properties/corners/enum",keyword:"enum",params:{allowedValues: schema6.properties.space.properties.corners.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
if(data19.unit !== undefined){
let data23 = data19.unit;
if(!((typeof data23 == "number") && (!(data23 % 1) && !isNaN(data23)))){
const err43 = {instancePath:instancePath+"/space/unit",schemaPath:"#/properties/space/properties/unit/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
if(typeof data23 == "number"){
if(data23 < 1 || isNaN(data23)){
const err44 = {instancePath:instancePath+"/space/unit",schemaPath:"#/properties/space/properties/unit/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
}
if(data19.increment !== undefined){
let data24 = data19.increment;
if(!((typeof data24 == "number") && (!(data24 % 1) && !isNaN(data24)))){
const err45 = {instancePath:instancePath+"/space/increment",schemaPath:"#/properties/space/properties/increment/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
if(typeof data24 == "number"){
if(data24 < 1 || isNaN(data24)){
const err46 = {instancePath:instancePath+"/space/increment",schemaPath:"#/properties/space/properties/increment/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
}
if(data19.vertical !== undefined){
if(typeof data19.vertical !== "boolean"){
const err47 = {instancePath:instancePath+"/space/vertical",schemaPath:"#/properties/space/properties/vertical/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
if(data19.width !== undefined){
let data26 = data19.width;
if(!((typeof data26 == "number") && (!(data26 % 1) && !isNaN(data26)))){
const err48 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
if(typeof data26 == "number"){
if(data26 < 1 || isNaN(data26)){
const err49 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
}
if(data19.height !== undefined){
let data27 = data19.height;
if(!((typeof data27 == "number") && (!(data27 % 1) && !isNaN(data27)))){
const err50 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
if(typeof data27 == "number"){
if(data27 < 1 || isNaN(data27)){
const err51 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
}
}
if(data19.layers !== undefined){
let data28 = data19.layers;
if(data28 && typeof data28 == "object" && !Array.isArray(data28)){
for(const key7 in data28){
const _errs61 = errors;
if(typeof key7 === "string"){
if(!pattern3.test(key7)){
const err52 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key7};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
var valid20 = _errs61 === errors;
if(!valid20){
const err53 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/propertyNames",keyword:"propertyNames",params:{propertyName: key7},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
for(const key8 in data28){
let data29 = data28[key8];
if(data29 && typeof data29 == "object" && !Array.isArray(data29)){
if(data29.type === undefined){
const err54 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
if(data29.default === undefined){
const err55 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/required",keyword:"required",params:{missingProperty: "default"},message:"must have required property '"+"default"+"'"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
for(const key9 in data29){
if(!(((((key9 === "type") || (key9 === "default")) || (key9 === "mutable")) || (key9 === "doc")) || (key9 === "public"))){
const err56 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
}
if(data29.type !== undefined){
if(typeof data29.type !== "string"){
const err57 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
if(data29.mutable !== undefined){
if(typeof data29.mutable !== "boolean"){
const err58 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/mutable",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/mutable/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
if(data29.doc !== undefined){
if(typeof data29.doc !== "string"){
const err59 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
if(data29.public !== undefined){
if(typeof data29.public !== "boolean"){
const err60 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/public",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/public/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
}
}
else {
const err61 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
}
else {
const err62 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
}
if(data19.blocksMove !== undefined){
if(!(validate25(data19.blocksMove, {instancePath:instancePath+"/space/blocksMove",parentData:data19,parentDataProperty:"blocksMove",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data19.blocksSight !== undefined){
if(!(validate25(data19.blocksSight, {instancePath:instancePath+"/space/blocksSight",parentData:data19,parentDataProperty:"blocksSight",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data19.size !== undefined){
let data36 = data19.size;
if(data36 && typeof data36 == "object" && !Array.isArray(data36)){
for(const key10 in data36){
if(!((key10 === "min") || (key10 === "max"))){
const err63 = {instancePath:instancePath+"/space/size",schemaPath:"#/properties/space/properties/size/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
if(data36.min !== undefined){
let data37 = data36.min;
if(Array.isArray(data37)){
if(data37.length > 3){
const err64 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
if(data37.length < 2){
const err65 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
const len5 = data37.length;
for(let i8=0; i8<len5; i8++){
let data38 = data37[i8];
if(!((typeof data38 == "number") && (!(data38 % 1) && !isNaN(data38)))){
const err66 = {instancePath:instancePath+"/space/size/min/" + i8,schemaPath:"#/properties/space/properties/size/properties/min/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
if(typeof data38 == "number"){
if(data38 < 1 || isNaN(data38)){
const err67 = {instancePath:instancePath+"/space/size/min/" + i8,schemaPath:"#/properties/space/properties/size/properties/min/items/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
}
}
}
else {
const err68 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
}
if(data36.max !== undefined){
let data39 = data36.max;
if(Array.isArray(data39)){
if(data39.length > 3){
const err69 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
if(data39.length < 2){
const err70 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
const len6 = data39.length;
for(let i9=0; i9<len6; i9++){
let data40 = data39[i9];
if(!((typeof data40 == "number") && (!(data40 % 1) && !isNaN(data40)))){
const err71 = {instancePath:instancePath+"/space/size/max/" + i9,schemaPath:"#/properties/space/properties/size/properties/max/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
if(typeof data40 == "number"){
if(data40 < 1 || isNaN(data40)){
const err72 = {instancePath:instancePath+"/space/size/max/" + i9,schemaPath:"#/properties/space/properties/size/properties/max/items/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
}
}
}
else {
const err73 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
}
}
else {
const err74 = {instancePath:instancePath+"/space/size",schemaPath:"#/properties/space/properties/size/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err74];
}
else {
vErrors.push(err74);
}
errors++;
}
}
if(data19.checks !== undefined){
let data41 = data19.checks;
if(Array.isArray(data41)){
const len7 = data41.length;
for(let i10=0; i10<len7; i10++){
let data42 = data41[i10];
if(data42 && typeof data42 == "object" && !Array.isArray(data42)){
if(data42.that === undefined){
const err75 = {instancePath:instancePath+"/space/checks/" + i10,schemaPath:"#/properties/space/properties/checks/items/required",keyword:"required",params:{missingProperty: "that"},message:"must have required property '"+"that"+"'"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
if(data42.message === undefined){
const err76 = {instancePath:instancePath+"/space/checks/" + i10,schemaPath:"#/properties/space/properties/checks/items/required",keyword:"required",params:{missingProperty: "message"},message:"must have required property '"+"message"+"'"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
for(const key11 in data42){
if(!((key11 === "that") || (key11 === "message"))){
const err77 = {instancePath:instancePath+"/space/checks/" + i10,schemaPath:"#/properties/space/properties/checks/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
}
if(data42.that !== undefined){
if(!(validate25(data42.that, {instancePath:instancePath+"/space/checks/" + i10+"/that",parentData:data42,parentDataProperty:"that",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data42.message !== undefined){
if(typeof data42.message !== "string"){
const err78 = {instancePath:instancePath+"/space/checks/" + i10+"/message",schemaPath:"#/properties/space/properties/checks/items/properties/message/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
}
}
else {
const err79 = {instancePath:instancePath+"/space/checks/" + i10,schemaPath:"#/properties/space/properties/checks/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
}
}
else {
const err80 = {instancePath:instancePath+"/space/checks",schemaPath:"#/properties/space/properties/checks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
if(data19.places !== undefined){
let data45 = data19.places;
if(Array.isArray(data45)){
const len8 = data45.length;
for(let i11=0; i11<len8; i11++){
if(!(validate22(data45[i11], {instancePath:instancePath+"/space/places/" + i11,parentData:data45,parentDataProperty:i11,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
let i12 = data45.length;
let j3;
if(i12 > 1){
outer1:
for(;i12--;){
for(j3 = i12; j3--;){
if(func0(data45[i12], data45[j3])){
const err81 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/uniqueItems",keyword:"uniqueItems",params:{i: i12, j: j3},message:"must NOT have duplicate items (items ## "+j3+" and "+i12+" are identical)"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
break outer1;
}
}
}
}
}
else {
const err82 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
}
if(data19.map !== undefined){
let data47 = data19.map;
if(data47 && typeof data47 == "object" && !Array.isArray(data47)){
if(data47.standard === undefined){
const err83 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/required",keyword:"required",params:{missingProperty: "standard"},message:"must have required property '"+"standard"+"'"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
for(const key12 in data47){
if(!((key12 === "standard") || (key12 === "only"))){
const err84 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
}
if(data47.standard !== undefined){
let data48 = data47.standard;
if(typeof data48 === "string"){
if(!pattern0.test(data48)){
const err85 = {instancePath:instancePath+"/space/map/standard",schemaPath:"#/properties/space/properties/map/properties/standard/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
}
else {
const err86 = {instancePath:instancePath+"/space/map/standard",schemaPath:"#/properties/space/properties/map/properties/standard/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
if(data47.only !== undefined){
if(typeof data47.only !== "boolean"){
const err87 = {instancePath:instancePath+"/space/map/only",schemaPath:"#/properties/space/properties/map/properties/only/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
}
}
else {
const err88 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
}
if(data19.levels !== undefined){
let data50 = data19.levels;
if(!((typeof data50 == "number") && (!(data50 % 1) && !isNaN(data50)))){
const err89 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
if(typeof data50 == "number"){
if(data50 < 1 || isNaN(data50)){
const err90 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err90];
}
else {
vErrors.push(err90);
}
errors++;
}
}
}
}
else {
const err91 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
}
if(data.globals !== undefined){
let data51 = data.globals;
if(data51 && typeof data51 == "object" && !Array.isArray(data51)){
for(const key13 in data51){
const _errs109 = errors;
if(typeof key13 === "string"){
if(!pattern3.test(key13)){
const err92 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key13};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
var valid35 = _errs109 === errors;
if(!valid35){
const err93 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/propertyNames",keyword:"propertyNames",params:{propertyName: key13},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
}
for(const key14 in data51){
let data52 = data51[key14];
if((typeof data52 !== "string") && (!(data52 && typeof data52 == "object" && !Array.isArray(data52)))){
const err94 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/type",keyword:"type",params:{type: schema6.properties.globals.additionalProperties.type},message:"must be string,object"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
if(data52 && typeof data52 == "object" && !Array.isArray(data52)){
if(data52.type === undefined){
const err95 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
for(const key15 in data52){
if(!(((((key15 === "type") || (key15 === "default")) || (key15 === "init")) || (key15 === "visible")) || (key15 === "doc"))){
const err96 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key15},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
}
if(data52.type !== undefined){
if(typeof data52.type !== "string"){
const err97 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/globals/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
}
if(data52.init !== undefined){
let data54 = data52.init;
if(((typeof data54 !== "string") && (!(typeof data54 == "number"))) && (typeof data54 !== "boolean")){
const err98 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/init",schemaPath:"#/properties/globals/additionalProperties/properties/init/type",keyword:"type",params:{type: schema6.properties.globals.additionalProperties.properties.init.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
if(data52.visible !== undefined){
let data55 = data52.visible;
if((((typeof data55 !== "string") && (!(typeof data55 == "number"))) && (typeof data55 !== "boolean")) && (!(data55 && typeof data55 == "object" && !Array.isArray(data55)))){
const err99 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/properties/visible/type",keyword:"type",params:{type: schema6.properties.globals.additionalProperties.properties.visible.type},message:"must be string,number,boolean,object"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
if(data55 && typeof data55 == "object" && !Array.isArray(data55)){
for(const key16 in data55){
const _errs120 = errors;
if(typeof key16 === "string"){
if(!pattern3.test(key16)){
const err100 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/properties/visible/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key16};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
}
var valid38 = _errs120 === errors;
if(!valid38){
const err101 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/properties/visible/propertyNames",keyword:"propertyNames",params:{propertyName: key16},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
}
for(const key17 in data55){
let data56 = data55[key17];
if(((typeof data56 !== "string") && (!(typeof data56 == "number"))) && (typeof data56 !== "boolean")){
const err102 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key17.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/properties/visible/additionalProperties/type",keyword:"type",params:{type: schema6.properties.globals.additionalProperties.properties.visible.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
}
}
}
if(data52.doc !== undefined){
if(typeof data52.doc !== "string"){
const err103 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/globals/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
}
}
}
}
else {
const err104 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
}
if(data.kinds !== undefined){
let data58 = data.kinds;
if(data58 && typeof data58 == "object" && !Array.isArray(data58)){
for(const key18 in data58){
const _errs128 = errors;
if(typeof key18 === "string"){
if(!pattern3.test(key18)){
const err105 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key18};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
}
var valid40 = _errs128 === errors;
if(!valid40){
const err106 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/propertyNames",keyword:"propertyNames",params:{propertyName: key18},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
}
for(const key19 in data58){
let data59 = data58[key19];
if(data59 && typeof data59 == "object" && !Array.isArray(data59)){
for(const key20 in data59){
if(!(((((((key20 === "doc") || (key20 === "agent")) || (key20 === "visible")) || (key20 === "fields")) || (key20 === "derived")) || (key20 === "checks")) || (key20 === "public"))){
const err107 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key20},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
}
if(data59.doc !== undefined){
if(typeof data59.doc !== "string"){
const err108 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
}
if(data59.agent !== undefined){
let data61 = data59.agent;
if(data61 && typeof data61 == "object" && !Array.isArray(data61)){
if(data61.seat === undefined){
const err109 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/required",keyword:"required",params:{missingProperty: "seat"},message:"must have required property '"+"seat"+"'"};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
for(const key21 in data61){
if(!(key21 === "seat")){
const err110 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key21},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err110];
}
else {
vErrors.push(err110);
}
errors++;
}
}
if(data61.seat !== undefined){
if(!(validate22(data61.seat, {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/seat",parentData:data61,parentDataProperty:"seat",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
}
else {
const err111 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
}
if(data59.visible !== undefined){
let data63 = data59.visible;
if((((typeof data63 !== "string") && (!(typeof data63 == "number"))) && (typeof data63 !== "boolean")) && (!(data63 && typeof data63 == "object" && !Array.isArray(data63)))){
const err112 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.visible.type},message:"must be string,number,boolean,object"};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
if(data63 && typeof data63 == "object" && !Array.isArray(data63)){
for(const key22 in data63){
const _errs141 = errors;
if(typeof key22 === "string"){
if(!pattern3.test(key22)){
const err113 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key22};
if(vErrors === null){
vErrors = [err113];
}
else {
vErrors.push(err113);
}
errors++;
}
}
var valid44 = _errs141 === errors;
if(!valid44){
const err114 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/propertyNames",keyword:"propertyNames",params:{propertyName: key22},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
}
for(const key23 in data63){
let data64 = data63[key23];
if(((typeof data64 !== "string") && (!(typeof data64 == "number"))) && (typeof data64 !== "boolean")){
const err115 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key23.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/visible/additionalProperties/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.visible.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
}
}
}
if(data59.fields !== undefined){
let data65 = data59.fields;
if(data65 && typeof data65 == "object" && !Array.isArray(data65)){
for(const key24 in data65){
const _errs147 = errors;
if(typeof key24 === "string"){
if(!pattern3.test(key24)){
const err116 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key24};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
}
var valid46 = _errs147 === errors;
if(!valid46){
const err117 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/propertyNames",keyword:"propertyNames",params:{propertyName: key24},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err117];
}
else {
vErrors.push(err117);
}
errors++;
}
}
for(const key25 in data65){
let data66 = data65[key25];
if((typeof data66 !== "string") && (!(data66 && typeof data66 == "object" && !Array.isArray(data66)))){
const err118 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.type},message:"must be string,object"};
if(vErrors === null){
vErrors = [err118];
}
else {
vErrors.push(err118);
}
errors++;
}
if(data66 && typeof data66 == "object" && !Array.isArray(data66)){
if(data66.type === undefined){
const err119 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err119];
}
else {
vErrors.push(err119);
}
errors++;
}
for(const key26 in data66){
if(!((((((key26 === "type") || (key26 === "default")) || (key26 === "init")) || (key26 === "visible")) || (key26 === "doc")) || (key26 === "public"))){
const err120 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key26},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err120];
}
else {
vErrors.push(err120);
}
errors++;
}
}
if(data66.type !== undefined){
if(typeof data66.type !== "string"){
const err121 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err121];
}
else {
vErrors.push(err121);
}
errors++;
}
}
if(data66.init !== undefined){
let data68 = data66.init;
if(((typeof data68 !== "string") && (!(typeof data68 == "number"))) && (typeof data68 !== "boolean")){
const err122 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/init",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/init/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.init.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err122];
}
else {
vErrors.push(err122);
}
errors++;
}
}
if(data66.visible !== undefined){
let data69 = data66.visible;
if((((typeof data69 !== "string") && (!(typeof data69 == "number"))) && (typeof data69 !== "boolean")) && (!(data69 && typeof data69 == "object" && !Array.isArray(data69)))){
const err123 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.visible.type},message:"must be string,number,boolean,object"};
if(vErrors === null){
vErrors = [err123];
}
else {
vErrors.push(err123);
}
errors++;
}
if(data69 && typeof data69 == "object" && !Array.isArray(data69)){
for(const key27 in data69){
const _errs158 = errors;
if(typeof key27 === "string"){
if(!pattern3.test(key27)){
const err124 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key27};
if(vErrors === null){
vErrors = [err124];
}
else {
vErrors.push(err124);
}
errors++;
}
}
var valid49 = _errs158 === errors;
if(!valid49){
const err125 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/propertyNames",keyword:"propertyNames",params:{propertyName: key27},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err125];
}
else {
vErrors.push(err125);
}
errors++;
}
}
for(const key28 in data69){
let data70 = data69[key28];
if(((typeof data70 !== "string") && (!(typeof data70 == "number"))) && (typeof data70 !== "boolean")){
const err126 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key28.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/additionalProperties/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.visible.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err126];
}
else {
vErrors.push(err126);
}
errors++;
}
}
}
}
if(data66.doc !== undefined){
if(typeof data66.doc !== "string"){
const err127 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err127];
}
else {
vErrors.push(err127);
}
errors++;
}
}
if(data66.public !== undefined){
if(typeof data66.public !== "boolean"){
const err128 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/public",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/public/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err128];
}
else {
vErrors.push(err128);
}
errors++;
}
}
}
}
}
else {
const err129 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err129];
}
else {
vErrors.push(err129);
}
errors++;
}
}
if(data59.derived !== undefined){
let data73 = data59.derived;
if(data73 && typeof data73 == "object" && !Array.isArray(data73)){
for(const key29 in data73){
const _errs168 = errors;
if(typeof key29 === "string"){
if(!pattern3.test(key29)){
const err130 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key29};
if(vErrors === null){
vErrors = [err130];
}
else {
vErrors.push(err130);
}
errors++;
}
}
var valid51 = _errs168 === errors;
if(!valid51){
const err131 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/propertyNames",keyword:"propertyNames",params:{propertyName: key29},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err131];
}
else {
vErrors.push(err131);
}
errors++;
}
}
for(const key30 in data73){
let data74 = data73[key30];
if(data74 && typeof data74 == "object" && !Array.isArray(data74)){
if(data74.type === undefined){
const err132 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err132];
}
else {
vErrors.push(err132);
}
errors++;
}
if(data74.value === undefined){
const err133 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/required",keyword:"required",params:{missingProperty: "value"},message:"must have required property '"+"value"+"'"};
if(vErrors === null){
vErrors = [err133];
}
else {
vErrors.push(err133);
}
errors++;
}
for(const key31 in data74){
if(!((((key31 === "type") || (key31 === "value")) || (key31 === "each")) || (key31 === "doc"))){
const err134 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key31},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err134];
}
else {
vErrors.push(err134);
}
errors++;
}
}
if(data74.type !== undefined){
if(typeof data74.type !== "string"){
const err135 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err135];
}
else {
vErrors.push(err135);
}
errors++;
}
}
if(data74.value !== undefined){
if(!(validate25(data74.value, {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/value",parentData:data74,parentDataProperty:"value",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data74.each !== undefined){
if(!(validate22(data74.each, {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/each",parentData:data74,parentDataProperty:"each",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data74.doc !== undefined){
if(typeof data74.doc !== "string"){
const err136 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err136];
}
else {
vErrors.push(err136);
}
errors++;
}
}
}
else {
const err137 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err137];
}
else {
vErrors.push(err137);
}
errors++;
}
}
}
else {
const err138 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err138];
}
else {
vErrors.push(err138);
}
errors++;
}
}
if(data59.checks !== undefined){
let data79 = data59.checks;
if(Array.isArray(data79)){
const len9 = data79.length;
for(let i13=0; i13<len9; i13++){
let data80 = data79[i13];
if(data80 && typeof data80 == "object" && !Array.isArray(data80)){
if(data80.that === undefined){
const err139 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/required",keyword:"required",params:{missingProperty: "that"},message:"must have required property '"+"that"+"'"};
if(vErrors === null){
vErrors = [err139];
}
else {
vErrors.push(err139);
}
errors++;
}
if(data80.message === undefined){
const err140 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/required",keyword:"required",params:{missingProperty: "message"},message:"must have required property '"+"message"+"'"};
if(vErrors === null){
vErrors = [err140];
}
else {
vErrors.push(err140);
}
errors++;
}
for(const key32 in data80){
if(!((key32 === "that") || (key32 === "message"))){
const err141 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key32},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err141];
}
else {
vErrors.push(err141);
}
errors++;
}
}
if(data80.that !== undefined){
if(!(validate25(data80.that, {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13+"/that",parentData:data80,parentDataProperty:"that",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data80.message !== undefined){
if(typeof data80.message !== "string"){
const err142 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13+"/message",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/properties/message/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err142];
}
else {
vErrors.push(err142);
}
errors++;
}
}
}
else {
const err143 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err143];
}
else {
vErrors.push(err143);
}
errors++;
}
}
}
else {
const err144 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err144];
}
else {
vErrors.push(err144);
}
errors++;
}
}
if(data59.public !== undefined){
if(typeof data59.public !== "boolean"){
const err145 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/public",schemaPath:"#/properties/kinds/additionalProperties/properties/public/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err145];
}
else {
vErrors.push(err145);
}
errors++;
}
}
}
else {
const err146 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err146];
}
else {
vErrors.push(err146);
}
errors++;
}
}
}
else {
const err147 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err147];
}
else {
vErrors.push(err147);
}
errors++;
}
}
if(data.relations !== undefined){
let data84 = data.relations;
if(data84 && typeof data84 == "object" && !Array.isArray(data84)){
for(const key33 in data84){
const _errs191 = errors;
if(typeof key33 === "string"){
if(!pattern3.test(key33)){
const err148 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key33};
if(vErrors === null){
vErrors = [err148];
}
else {
vErrors.push(err148);
}
errors++;
}
}
var valid57 = _errs191 === errors;
if(!valid57){
const err149 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/propertyNames",keyword:"propertyNames",params:{propertyName: key33},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err149];
}
else {
vErrors.push(err149);
}
errors++;
}
}
for(const key34 in data84){
let data85 = data84[key34];
if(data85 && typeof data85 == "object" && !Array.isArray(data85)){
if(data85.from === undefined){
const err150 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err150];
}
else {
vErrors.push(err150);
}
errors++;
}
if(data85.to === undefined){
const err151 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err151];
}
else {
vErrors.push(err151);
}
errors++;
}
for(const key35 in data85){
if(!((((key35 === "from") || (key35 === "to")) || (key35 === "inverse")) || (key35 === "doc"))){
const err152 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key35},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err152];
}
else {
vErrors.push(err152);
}
errors++;
}
}
if(data85.from !== undefined){
if(!(validate22(data85.from, {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/from",parentData:data85,parentDataProperty:"from",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data85.to !== undefined){
if(!(validate22(data85.to, {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/to",parentData:data85,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data85.inverse !== undefined){
if(!(validate22(data85.inverse, {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/inverse",parentData:data85,parentDataProperty:"inverse",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data85.doc !== undefined){
if(typeof data85.doc !== "string"){
const err153 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/relations/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err153];
}
else {
vErrors.push(err153);
}
errors++;
}
}
}
else {
const err154 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err154];
}
else {
vErrors.push(err154);
}
errors++;
}
}
}
else {
const err155 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err155];
}
else {
vErrors.push(err155);
}
errors++;
}
}
if(data.signals !== undefined){
let data90 = data.signals;
if(data90 && typeof data90 == "object" && !Array.isArray(data90)){
for(const key36 in data90){
const _errs203 = errors;
if(typeof key36 === "string"){
if(!pattern17.test(key36)){
const err156 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern1},message:"must match pattern \""+namePattern1+"\"",propertyName:key36};
if(vErrors === null){
vErrors = [err156];
}
else {
vErrors.push(err156);
}
errors++;
}
}
var valid60 = _errs203 === errors;
if(!valid60){
const err157 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/propertyNames",keyword:"propertyNames",params:{propertyName: key36},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err157];
}
else {
vErrors.push(err157);
}
errors++;
}
}
for(const key37 in data90){
let data91 = data90[key37];
if(data91 && typeof data91 == "object" && !Array.isArray(data91)){
for(const key38 in data91){
if(!(((key38 === "params") || (key38 === "doc")) || (key38 === "returns"))){
const err158 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key38},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err158];
}
else {
vErrors.push(err158);
}
errors++;
}
}
if(data91.params !== undefined){
if(!(validate37(data91.params, {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",parentData:data91,parentDataProperty:"params",rootData}))){
vErrors = vErrors === null ? validate37.errors : vErrors.concat(validate37.errors);
errors = vErrors.length;
}
}
if(data91.doc !== undefined){
if(typeof data91.doc !== "string"){
const err159 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/signals/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err159];
}
else {
vErrors.push(err159);
}
errors++;
}
}
if(data91.returns !== undefined){
if(!(validate37(data91.returns, {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",parentData:data91,parentDataProperty:"returns",rootData}))){
vErrors = vErrors === null ? validate37.errors : vErrors.concat(validate37.errors);
errors = vErrors.length;
}
}
}
else {
const err160 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err160];
}
else {
vErrors.push(err160);
}
errors++;
}
}
}
else {
const err161 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err161];
}
else {
vErrors.push(err161);
}
errors++;
}
}
if(data.reactions !== undefined){
let data95 = data.reactions;
if(Array.isArray(data95)){
const len10 = data95.length;
for(let i14=0; i14<len10; i14++){
let data96 = data95[i14];
if(data96 && typeof data96 == "object" && !Array.isArray(data96)){
if(data96.on === undefined){
const err162 = {instancePath:instancePath+"/reactions/" + i14,schemaPath:"#/properties/reactions/items/required",keyword:"required",params:{missingProperty: "on"},message:"must have required property '"+"on"+"'"};
if(vErrors === null){
vErrors = [err162];
}
else {
vErrors.push(err162);
}
errors++;
}
if(data96.do === undefined){
const err163 = {instancePath:instancePath+"/reactions/" + i14,schemaPath:"#/properties/reactions/items/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err163];
}
else {
vErrors.push(err163);
}
errors++;
}
for(const key39 in data96){
if(!((((key39 === "on") || (key39 === "when")) || (key39 === "do")) || (key39 === "doc"))){
const err164 = {instancePath:instancePath+"/reactions/" + i14,schemaPath:"#/properties/reactions/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key39},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err164];
}
else {
vErrors.push(err164);
}
errors++;
}
}
if(data96.on !== undefined){
let data97 = data96.on;
if(typeof data97 === "string"){
if(!pattern17.test(data97)){
const err165 = {instancePath:instancePath+"/reactions/" + i14+"/on",schemaPath:"#/properties/reactions/items/properties/on/pattern",keyword:"pattern",params:{pattern: namePattern1},message:"must match pattern \""+namePattern1+"\""};
if(vErrors === null){
vErrors = [err165];
}
else {
vErrors.push(err165);
}
errors++;
}
}
else {
const err166 = {instancePath:instancePath+"/reactions/" + i14+"/on",schemaPath:"#/properties/reactions/items/properties/on/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err166];
}
else {
vErrors.push(err166);
}
errors++;
}
}
if(data96.when !== undefined){
if(!(validate25(data96.when, {instancePath:instancePath+"/reactions/" + i14+"/when",parentData:data96,parentDataProperty:"when",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data96.do !== undefined){
let data99 = data96.do;
if(Array.isArray(data99)){
const len11 = data99.length;
for(let i15=0; i15<len11; i15++){
if(!(validate41(data99[i15], {instancePath:instancePath+"/reactions/" + i14+"/do/" + i15,parentData:data99,parentDataProperty:i15,rootData}))){
vErrors = vErrors === null ? validate41.errors : vErrors.concat(validate41.errors);
errors = vErrors.length;
}
}
}
else {
const err167 = {instancePath:instancePath+"/reactions/" + i14+"/do",schemaPath:"#/properties/reactions/items/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err167];
}
else {
vErrors.push(err167);
}
errors++;
}
}
if(data96.doc !== undefined){
if(typeof data96.doc !== "string"){
const err168 = {instancePath:instancePath+"/reactions/" + i14+"/doc",schemaPath:"#/properties/reactions/items/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err168];
}
else {
vErrors.push(err168);
}
errors++;
}
}
}
else {
const err169 = {instancePath:instancePath+"/reactions/" + i14,schemaPath:"#/properties/reactions/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err169];
}
else {
vErrors.push(err169);
}
errors++;
}
}
}
else {
const err170 = {instancePath:instancePath+"/reactions",schemaPath:"#/properties/reactions/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err170];
}
else {
vErrors.push(err170);
}
errors++;
}
}
if(data.procedures !== undefined){
let data102 = data.procedures;
if(data102 && typeof data102 == "object" && !Array.isArray(data102)){
for(const key40 in data102){
const _errs227 = errors;
if(typeof key40 === "string"){
if(!pattern3.test(key40)){
const err171 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key40};
if(vErrors === null){
vErrors = [err171];
}
else {
vErrors.push(err171);
}
errors++;
}
}
var valid68 = _errs227 === errors;
if(!valid68){
const err172 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/propertyNames",keyword:"propertyNames",params:{propertyName: key40},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err172];
}
else {
vErrors.push(err172);
}
errors++;
}
}
for(const key41 in data102){
let data103 = data102[key41];
if(data103 && typeof data103 == "object" && !Array.isArray(data103)){
if(data103.do === undefined){
const err173 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err173];
}
else {
vErrors.push(err173);
}
errors++;
}
for(const key42 in data103){
if(!((((key42 === "params") || (key42 === "returns")) || (key42 === "do")) || (key42 === "doc"))){
const err174 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key42},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err174];
}
else {
vErrors.push(err174);
}
errors++;
}
}
if(data103.params !== undefined){
if(!(validate37(data103.params, {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",parentData:data103,parentDataProperty:"params",rootData}))){
vErrors = vErrors === null ? validate37.errors : vErrors.concat(validate37.errors);
errors = vErrors.length;
}
}
if(data103.returns !== undefined){
if(!(validate37(data103.returns, {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",parentData:data103,parentDataProperty:"returns",rootData}))){
vErrors = vErrors === null ? validate37.errors : vErrors.concat(validate37.errors);
errors = vErrors.length;
}
}
if(data103.do !== undefined){
let data106 = data103.do;
if(Array.isArray(data106)){
const len12 = data106.length;
for(let i16=0; i16<len12; i16++){
if(!(validate41(data106[i16], {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/do/" + i16,parentData:data106,parentDataProperty:i16,rootData}))){
vErrors = vErrors === null ? validate41.errors : vErrors.concat(validate41.errors);
errors = vErrors.length;
}
}
}
else {
const err175 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/do",schemaPath:"#/properties/procedures/additionalProperties/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err175];
}
else {
vErrors.push(err175);
}
errors++;
}
}
if(data103.doc !== undefined){
if(typeof data103.doc !== "string"){
const err176 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/procedures/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err176];
}
else {
vErrors.push(err176);
}
errors++;
}
}
}
else {
const err177 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err177];
}
else {
vErrors.push(err177);
}
errors++;
}
}
}
else {
const err178 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err178];
}
else {
vErrors.push(err178);
}
errors++;
}
}
if(data.intents !== undefined){
let data109 = data.intents;
if(data109 && typeof data109 == "object" && !Array.isArray(data109)){
for(const key43 in data109){
const _errs241 = errors;
if(typeof key43 === "string"){
if(!pattern3.test(key43)){
const err179 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key43};
if(vErrors === null){
vErrors = [err179];
}
else {
vErrors.push(err179);
}
errors++;
}
}
var valid73 = _errs241 === errors;
if(!valid73){
const err180 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/propertyNames",keyword:"propertyNames",params:{propertyName: key43},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err180];
}
else {
vErrors.push(err180);
}
errors++;
}
}
for(const key44 in data109){
let data110 = data109[key44];
if(data110 && typeof data110 == "object" && !Array.isArray(data110)){
if(data110.effects === undefined){
const err181 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/required",keyword:"required",params:{missingProperty: "effects"},message:"must have required property '"+"effects"+"'"};
if(vErrors === null){
vErrors = [err181];
}
else {
vErrors.push(err181);
}
errors++;
}
if(data110.actor === undefined){
const err182 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/required",keyword:"required",params:{missingProperty: "actor"},message:"must have required property '"+"actor"+"'"};
if(vErrors === null){
vErrors = [err182];
}
else {
vErrors.push(err182);
}
errors++;
}
for(const key45 in data110){
if(!((((((key45 === "doc") || (key45 === "params")) || (key45 === "gate")) || (key45 === "effects")) || (key45 === "actor")) || (key45 === "returns"))){
const err183 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key45},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err183];
}
else {
vErrors.push(err183);
}
errors++;
}
}
if(data110.doc !== undefined){
if(typeof data110.doc !== "string"){
const err184 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/intents/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err184];
}
else {
vErrors.push(err184);
}
errors++;
}
}
if(data110.params !== undefined){
let data112 = data110.params;
if(data112 && typeof data112 == "object" && !Array.isArray(data112)){
for(const key46 in data112){
const _errs250 = errors;
if(typeof key46 === "string"){
if(!pattern3.test(key46)){
const err185 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key46};
if(vErrors === null){
vErrors = [err185];
}
else {
vErrors.push(err185);
}
errors++;
}
}
var valid76 = _errs250 === errors;
if(!valid76){
const err186 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key46},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err186];
}
else {
vErrors.push(err186);
}
errors++;
}
}
for(const key47 in data112){
let data113 = data112[key47];
const _errs253 = errors;
let valid78 = false;
const _errs254 = errors;
if(typeof data113 !== "string"){
const err187 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/0/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err187];
}
else {
vErrors.push(err187);
}
errors++;
}
var _valid0 = _errs254 === errors;
valid78 = valid78 || _valid0;
if(!valid78){
const _errs256 = errors;
if(data113 && typeof data113 == "object" && !Array.isArray(data113)){
if(data113.type === undefined){
const err188 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err188];
}
else {
vErrors.push(err188);
}
errors++;
}
for(const key48 in data113){
if(!((((key48 === "type") || (key48 === "in")) || (key48 === "range")) || (key48 === "contact"))){
const err189 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key48},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err189];
}
else {
vErrors.push(err189);
}
errors++;
}
}
if(data113.type !== undefined){
if(typeof data113.type !== "string"){
const err190 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err190];
}
else {
vErrors.push(err190);
}
errors++;
}
}
if(data113.in !== undefined){
if(!(validate25(data113.in, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/in",parentData:data113,parentDataProperty:"in",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data113.range !== undefined){
let data116 = data113.range;
if(data116 && typeof data116 == "object" && !Array.isArray(data116)){
if(data116.min === undefined){
const err191 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required",keyword:"required",params:{missingProperty: "min"},message:"must have required property '"+"min"+"'"};
if(vErrors === null){
vErrors = [err191];
}
else {
vErrors.push(err191);
}
errors++;
}
if(data116.max === undefined){
const err192 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required",keyword:"required",params:{missingProperty: "max"},message:"must have required property '"+"max"+"'"};
if(vErrors === null){
vErrors = [err192];
}
else {
vErrors.push(err192);
}
errors++;
}
for(const key49 in data116){
if(!(((key49 === "min") || (key49 === "max")) || (key49 === "step"))){
const err193 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key49},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err193];
}
else {
vErrors.push(err193);
}
errors++;
}
}
if(data116.min !== undefined){
if(!(validate25(data116.min, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/min",parentData:data116,parentDataProperty:"min",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data116.max !== undefined){
if(!(validate25(data116.max, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/max",parentData:data116,parentDataProperty:"max",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data116.step !== undefined){
if(!(validate25(data116.step, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/step",parentData:data116,parentDataProperty:"step",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err194 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err194];
}
else {
vErrors.push(err194);
}
errors++;
}
}
if(data113.contact !== undefined){
if(!(validate22(data113.contact, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/contact",parentData:data113,parentDataProperty:"contact",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
}
else {
const err195 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err195];
}
else {
vErrors.push(err195);
}
errors++;
}
var _valid0 = _errs256 === errors;
valid78 = valid78 || _valid0;
}
if(!valid78){
const err196 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err196];
}
else {
vErrors.push(err196);
}
errors++;
}
else {
errors = _errs253;
if(vErrors !== null){
if(_errs253){
vErrors.length = _errs253;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err197 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err197];
}
else {
vErrors.push(err197);
}
errors++;
}
}
if(data110.gate !== undefined){
let data121 = data110.gate;
const _errs270 = errors;
let valid81 = false;
const _errs271 = errors;
if(!(validate25(data121, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",parentData:data110,parentDataProperty:"gate",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
var _valid1 = _errs271 === errors;
valid81 = valid81 || _valid1;
if(!valid81){
const _errs272 = errors;
if(Array.isArray(data121)){
const len13 = data121.length;
for(let i17=0; i17<len13; i17++){
if(!(validate25(data121[i17], {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate/" + i17,parentData:data121,parentDataProperty:i17,rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err198 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf/1/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err198];
}
else {
vErrors.push(err198);
}
errors++;
}
var _valid1 = _errs272 === errors;
valid81 = valid81 || _valid1;
}
if(!valid81){
const err199 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err199];
}
else {
vErrors.push(err199);
}
errors++;
}
else {
errors = _errs270;
if(vErrors !== null){
if(_errs270){
vErrors.length = _errs270;
}
else {
vErrors = null;
}
}
}
}
if(data110.effects !== undefined){
let data123 = data110.effects;
if(Array.isArray(data123)){
const len14 = data123.length;
for(let i18=0; i18<len14; i18++){
if(!(validate41(data123[i18], {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects/" + i18,parentData:data123,parentDataProperty:i18,rootData}))){
vErrors = vErrors === null ? validate41.errors : vErrors.concat(validate41.errors);
errors = vErrors.length;
}
}
}
else {
const err200 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects",schemaPath:"#/properties/intents/additionalProperties/properties/effects/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err200];
}
else {
vErrors.push(err200);
}
errors++;
}
}
if(data110.actor !== undefined){
if(!(validate22(data110.actor, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/actor",parentData:data110,parentDataProperty:"actor",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data110.returns !== undefined){
if(!(validate37(data110.returns, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",parentData:data110,parentDataProperty:"returns",rootData}))){
vErrors = vErrors === null ? validate37.errors : vErrors.concat(validate37.errors);
errors = vErrors.length;
}
}
}
else {
const err201 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err201];
}
else {
vErrors.push(err201);
}
errors++;
}
}
}
else {
const err202 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err202];
}
else {
vErrors.push(err202);
}
errors++;
}
}
if(data.menus !== undefined){
let data127 = data.menus;
if(data127 && typeof data127 == "object" && !Array.isArray(data127)){
for(const key50 in data127){
const _errs282 = errors;
if(typeof key50 === "string"){
if(!pattern3.test(key50)){
const err203 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key50};
if(vErrors === null){
vErrors = [err203];
}
else {
vErrors.push(err203);
}
errors++;
}
}
var valid86 = _errs282 === errors;
if(!valid86){
const err204 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/propertyNames",keyword:"propertyNames",params:{propertyName: key50},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err204];
}
else {
vErrors.push(err204);
}
errors++;
}
}
for(const key51 in data127){
let data128 = data127[key51];
if(Array.isArray(data128)){
const len15 = data128.length;
for(let i19=0; i19<len15; i19++){
if(!(validate22(data128[i19], {instancePath:instancePath+"/menus/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i19,parentData:data128,parentDataProperty:i19,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
let i20 = data128.length;
let j4;
if(i20 > 1){
outer2:
for(;i20--;){
for(j4 = i20; j4--;){
if(func0(data128[i20], data128[j4])){
const err205 = {instancePath:instancePath+"/menus/" + key51.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/menus/additionalProperties/uniqueItems",keyword:"uniqueItems",params:{i: i20, j: j4},message:"must NOT have duplicate items (items ## "+j4+" and "+i20+" are identical)"};
if(vErrors === null){
vErrors = [err205];
}
else {
vErrors.push(err205);
}
errors++;
break outer2;
}
}
}
}
}
else {
const err206 = {instancePath:instancePath+"/menus/" + key51.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/menus/additionalProperties/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err206];
}
else {
vErrors.push(err206);
}
errors++;
}
}
}
else {
const err207 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err207];
}
else {
vErrors.push(err207);
}
errors++;
}
}
if(data.flow !== undefined){
let data130 = data.flow;
if(Array.isArray(data130)){
const len16 = data130.length;
for(let i21=0; i21<len16; i21++){
if(!(validate41(data130[i21], {instancePath:instancePath+"/flow/" + i21,parentData:data130,parentDataProperty:i21,rootData}))){
vErrors = vErrors === null ? validate41.errors : vErrors.concat(validate41.errors);
errors = vErrors.length;
}
}
}
else {
const err208 = {instancePath:instancePath+"/flow",schemaPath:"#/properties/flow/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err208];
}
else {
vErrors.push(err208);
}
errors++;
}
}
if(data.reports !== undefined){
let data132 = data.reports;
if(data132 && typeof data132 == "object" && !Array.isArray(data132)){
for(const key52 in data132){
const _errs292 = errors;
if(typeof key52 === "string"){
if(!pattern3.test(key52)){
const err209 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key52};
if(vErrors === null){
vErrors = [err209];
}
else {
vErrors.push(err209);
}
errors++;
}
}
var valid93 = _errs292 === errors;
if(!valid93){
const err210 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/propertyNames",keyword:"propertyNames",params:{propertyName: key52},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err210];
}
else {
vErrors.push(err210);
}
errors++;
}
}
for(const key53 in data132){
let data133 = data132[key53];
if(data133 && typeof data133 == "object" && !Array.isArray(data133)){
if(data133.fields === undefined){
const err211 = {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/required",keyword:"required",params:{missingProperty: "fields"},message:"must have required property '"+"fields"+"'"};
if(vErrors === null){
vErrors = [err211];
}
else {
vErrors.push(err211);
}
errors++;
}
for(const key54 in data133){
if(!(((key54 === "fields") || (key54 === "subject")) || (key54 === "recall"))){
const err212 = {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key54},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err212];
}
else {
vErrors.push(err212);
}
errors++;
}
}
if(data133.fields !== undefined){
if(!(validate37(data133.fields, {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",parentData:data133,parentDataProperty:"fields",rootData}))){
vErrors = vErrors === null ? validate37.errors : vErrors.concat(validate37.errors);
errors = vErrors.length;
}
}
if(data133.subject !== undefined){
if(!(validate22(data133.subject, {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/subject",parentData:data133,parentDataProperty:"subject",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data133.recall !== undefined){
if(false !== data133.recall){
const err213 = {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/recall",schemaPath:"#/properties/reports/additionalProperties/properties/recall/const",keyword:"const",params:{allowedValue: false},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err213];
}
else {
vErrors.push(err213);
}
errors++;
}
}
}
else {
const err214 = {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err214];
}
else {
vErrors.push(err214);
}
errors++;
}
}
}
else {
const err215 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err215];
}
else {
vErrors.push(err215);
}
errors++;
}
}
}
else {
const err216 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err216];
}
else {
vErrors.push(err216);
}
errors++;
}
validate21.errors = vErrors;
return errors === 0;
}
