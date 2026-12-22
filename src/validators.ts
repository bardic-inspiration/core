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

"use strict";
export const ruleset = validate21;
const schema6 = {"$defs":{"effect":{"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"$ref":"#/$defs/exprMap"}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"$ref":"#/$defs/name"},"n":{"$ref":"#/$defs/expr"},"d":{"$ref":"#/$defs/expr"}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"$ref":"#/$defs/expr"},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"$ref":"#/$defs/name"},"as":{"$ref":"#/$defs/name"},"fields":{"$ref":"#/$defs/exprMap"}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"$ref":"#/$defs/expr"}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"$ref":"#/$defs/expr"},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"$ref":"#/$defs/name"},"in":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"offer":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/name"}},"default":{"$ref":"#/$defs/exprMap"}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"$ref":"#/$defs/name"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"subject":{"$ref":"#/$defs/expr"}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]},"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"exprMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","ruleset"],"properties":{"format":{"const":4},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"open":{"type":"array","items":{"type":"string"}},"uses":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"pattern":{"$ref":"#/$defs/name"},"with":{"type":"object"}},"required":["pattern"]}},"seats":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1,"uniqueItems":true},"enums":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"array","items":{"type":"string","pattern":"^[A-Za-z0-9_./-]+$"},"minItems":1,"uniqueItems":true}},"tables":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{}},"space":{"type":"object","additionalProperties":false,"properties":{"grid":{"enum":["square","none"]},"adjacency":{"enum":[4,8]},"corners":{"enum":["open","closed"]},"unit":{"type":"integer","minimum":1},"increment":{"type":"integer","minimum":1},"vertical":{"type":"boolean"},"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"layers":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"mutable":{"type":"boolean"},"doc":{"type":"string"},"public":{"type":"boolean"}},"required":["type","default"]}},"blocksMove":{"$ref":"#/$defs/expr"},"blocksSight":{"$ref":"#/$defs/expr"},"size":{"type":"object","additionalProperties":false,"properties":{"min":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":3},"max":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":3}},"required":[]},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"$ref":"#/$defs/expr"},"message":{"type":"string"}},"required":["that","message"]}},"places":{"type":"array","items":{"$ref":"#/$defs/name"},"uniqueItems":true},"map":{"type":"object","additionalProperties":false,"properties":{"standard":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"only":{"type":"boolean"}},"required":["standard"]},"levels":{"type":"integer","minimum":1}},"required":["grid"]},"globals":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","object"],"additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"doc":{"type":"string"}},"required":["type"]}},"kinds":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"agent":{"type":"object","additionalProperties":false,"properties":{"seat":{"$ref":"#/$defs/name"},"archetype":{"$ref":"#/$defs/expr"}},"required":["seat"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","object"],"additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"doc":{"type":"string"},"public":{"type":"boolean"}},"required":["type"]}},"derived":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"value":{"$ref":"#/$defs/expr"},"each":{"$ref":"#/$defs/name"},"doc":{"type":"string"}},"required":["type","value"]}},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"$ref":"#/$defs/expr"},"message":{"type":"string"}},"required":["that","message"]}},"public":{"type":"boolean"}},"required":[]}},"relations":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"from":{"$ref":"#/$defs/name"},"to":{"$ref":"#/$defs/name"},"inverse":{"$ref":"#/$defs/name"},"doc":{"type":"string"}},"required":["from","to"]}},"signals":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"$ref":"#/$defs/typeMap"},"doc":{"type":"string"},"returns":{"$ref":"#/$defs/typeMap"}},"required":[]}},"reactions":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"on":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"when":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["on","do"]}},"procedures":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"$ref":"#/$defs/typeMap"},"returns":{"$ref":"#/$defs/typeMap"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["do"]}},"intents":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"anyOf":[{"type":"string"},{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"in":{"$ref":"#/$defs/expr"},"range":{"type":"object","additionalProperties":false,"properties":{"min":{"$ref":"#/$defs/expr"},"max":{"$ref":"#/$defs/expr"},"step":{"$ref":"#/$defs/expr"}},"required":["min","max"]},"contact":{"$ref":"#/$defs/name"}},"required":["type"]}]}},"gate":{"anyOf":[{"$ref":"#/$defs/expr"},{"type":"array","items":{"$ref":"#/$defs/expr"}}]},"effects":{"type":"array","items":{"$ref":"#/$defs/effect"}},"actor":{"$ref":"#/$defs/name"},"returns":{"$ref":"#/$defs/typeMap"}},"required":["effects","actor"]}},"menus":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"array","items":{"$ref":"#/$defs/name"},"uniqueItems":true}},"flow":{"type":"array","items":{"$ref":"#/$defs/effect"}},"reports":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"fields":{"$ref":"#/$defs/typeMap"},"subject":{"$ref":"#/$defs/name"},"recall":{"const":false}},"required":["fields"]}}}};
const func2 = Object.prototype.hasOwnProperty;
const func0 = equal;
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern2 = new RegExp("^[a-z][A-Za-z0-9_]*$", "u");
const pattern4 = new RegExp("^[A-Za-z0-9_./-]+$", "u");
const pattern16 = new RegExp("^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$", "u");
const schema7 = {"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"};

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(typeof data === "string"){
if(!pattern2.test(data)){
const err0 = {instancePath,schemaPath:"#/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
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

const schema9 = {"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}};

function validate38(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern2.test(key0)){
const err0 = {instancePath,schemaPath:"#/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key0};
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
validate38.errors = vErrors;
return errors === 0;
}

const schema10 = {"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"$ref":"#/$defs/exprMap"}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"$ref":"#/$defs/name"},"n":{"$ref":"#/$defs/expr"},"d":{"$ref":"#/$defs/expr"}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"$ref":"#/$defs/expr"},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"$ref":"#/$defs/name"},"as":{"$ref":"#/$defs/name"},"fields":{"$ref":"#/$defs/exprMap"}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"$ref":"#/$defs/expr"}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"$ref":"#/$defs/expr"},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"$ref":"#/$defs/name"},"in":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"offer":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/name"}},"default":{"$ref":"#/$defs/exprMap"}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"$ref":"#/$defs/name"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"subject":{"$ref":"#/$defs/expr"}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]};
const schema11 = {"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}};

function validate43(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern2.test(key0)){
const err0 = {instancePath,schemaPath:"#/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key0};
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
validate43.errors = vErrors;
return errors === 0;
}

const wrapper0 = {validate: validate42};
const func6 = ucs2length;

function validate42(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(!(validate43(data.let, {instancePath:instancePath+"/let",parentData:data,parentDataProperty:"let",rootData}))){
vErrors = vErrors === null ? validate43.errors : vErrors.concat(validate43.errors);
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
if(!pattern2.test(key6)){
const err52 = {instancePath:instancePath+"/set",schemaPath:"#/allOf/3/then/properties/set/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key6};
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
if(!(validate43(data10.fields, {instancePath:instancePath+"/create/fields",parentData:data10,parentDataProperty:"fields",rootData}))){
vErrors = vErrors === null ? validate43.errors : vErrors.concat(validate43.errors);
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
if(!(validate43(data35.with, {instancePath:instancePath+"/prompt/with",parentData:data35,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate43.errors : vErrors.concat(validate43.errors);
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
if(!pattern2.test(key20)){
const err123 = {instancePath:instancePath+"/prompt/as",schemaPath:"#/allOf/11/then/properties/prompt/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key20};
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
if(!(validate43(data35.default, {instancePath:instancePath+"/prompt/default",parentData:data35,parentDataProperty:"default",rootData}))){
vErrors = vErrors === null ? validate43.errors : vErrors.concat(validate43.errors);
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
if(!pattern16.test(data47)){
const err138 = {instancePath:instancePath+"/emit",schemaPath:"#/allOf/13/then/properties/emit/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"+"\""};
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
if(!(validate43(data.with, {instancePath:instancePath+"/with",parentData:data,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate43.errors : vErrors.concat(validate43.errors);
errors = vErrors.length;
}
}
if(data.as !== undefined){
let data49 = data.as;
if(data49 && typeof data49 == "object" && !Array.isArray(data49)){
for(const key24 in data49){
const _errs188 = errors;
if(typeof key24 === "string"){
if(!pattern2.test(key24)){
const err140 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/13/then/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key24};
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
if(!(validate43(data.with, {instancePath:instancePath+"/with",parentData:data,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate43.errors : vErrors.concat(validate43.errors);
errors = vErrors.length;
}
}
if(data.as !== undefined){
let data53 = data.as;
if(data53 && typeof data53 == "object" && !Array.isArray(data53)){
for(const key27 in data53){
const _errs201 = errors;
if(typeof key27 === "string"){
if(!pattern2.test(key27)){
const err148 = {instancePath:instancePath+"/as",schemaPath:"#/allOf/14/then/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key27};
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
if(!(validate43(data55.with, {instancePath:instancePath+"/observe/with",parentData:data55,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate43.errors : vErrors.concat(validate43.errors);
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
if(!(validate43(data69.with, {instancePath:instancePath+"/replaceMemory/with",parentData:data69,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate43.errors : vErrors.concat(validate43.errors);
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
if(!(validate43(data74.with, {instancePath:instancePath+"/fabricate/with",parentData:data74,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate43.errors : vErrors.concat(validate43.errors);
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
validate42.errors = vErrors;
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
if(data.uses !== undefined){
let data7 = data.uses;
if(Array.isArray(data7)){
const len1 = data7.length;
for(let i1=0; i1<len1; i1++){
let data8 = data7[i1];
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
if(data8.pattern === undefined){
const err15 = {instancePath:instancePath+"/uses/" + i1,schemaPath:"#/properties/uses/items/required",keyword:"required",params:{missingProperty: "pattern"},message:"must have required property '"+"pattern"+"'"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
for(const key2 in data8){
if(!((key2 === "pattern") || (key2 === "with"))){
const err16 = {instancePath:instancePath+"/uses/" + i1,schemaPath:"#/properties/uses/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
if(data8.pattern !== undefined){
if(!(validate22(data8.pattern, {instancePath:instancePath+"/uses/" + i1+"/pattern",parentData:data8,parentDataProperty:"pattern",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data8.with !== undefined){
let data10 = data8.with;
if(!(data10 && typeof data10 == "object" && !Array.isArray(data10))){
const err17 = {instancePath:instancePath+"/uses/" + i1+"/with",schemaPath:"#/properties/uses/items/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
}
else {
const err18 = {instancePath:instancePath+"/uses/" + i1,schemaPath:"#/properties/uses/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
}
else {
const err19 = {instancePath:instancePath+"/uses",schemaPath:"#/properties/uses/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
if(data.seats !== undefined){
let data11 = data.seats;
if(Array.isArray(data11)){
if(data11.length < 1){
const err20 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
const len2 = data11.length;
for(let i2=0; i2<len2; i2++){
if(!(validate22(data11[i2], {instancePath:instancePath+"/seats/" + i2,parentData:data11,parentDataProperty:i2,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
let i3 = data11.length;
let j0;
if(i3 > 1){
outer0:
for(;i3--;){
for(j0 = i3; j0--;){
if(func0(data11[i3], data11[j0])){
const err21 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/uniqueItems",keyword:"uniqueItems",params:{i: i3, j: j0},message:"must NOT have duplicate items (items ## "+j0+" and "+i3+" are identical)"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
break outer0;
}
}
}
}
}
else {
const err22 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
if(data.enums !== undefined){
let data13 = data.enums;
if(data13 && typeof data13 == "object" && !Array.isArray(data13)){
for(const key3 in data13){
const _errs29 = errors;
if(typeof key3 === "string"){
if(!pattern2.test(key3)){
const err23 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
var valid10 = _errs29 === errors;
if(!valid10){
const err24 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/propertyNames",keyword:"propertyNames",params:{propertyName: key3},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
for(const key4 in data13){
let data14 = data13[key4];
if(Array.isArray(data14)){
if(data14.length < 1){
const err25 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
const len3 = data14.length;
for(let i4=0; i4<len3; i4++){
let data15 = data14[i4];
if(typeof data15 === "string"){
if(!pattern4.test(data15)){
const err26 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i4,schemaPath:"#/properties/enums/additionalProperties/items/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9_./-]+$"},message:"must match pattern \""+"^[A-Za-z0-9_./-]+$"+"\""};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
else {
const err27 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i4,schemaPath:"#/properties/enums/additionalProperties/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
let i5 = data14.length;
let j1;
if(i5 > 1){
const indices0 = {};
for(;i5--;){
let item0 = data14[i5];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j1 = indices0[item0];
const err28 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/uniqueItems",keyword:"uniqueItems",params:{i: i5, j: j1},message:"must NOT have duplicate items (items ## "+j1+" and "+i5+" are identical)"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
break;
}
indices0[item0] = i5;
}
}
}
else {
const err29 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
}
else {
const err30 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
if(data.tables !== undefined){
let data16 = data.tables;
if(data16 && typeof data16 == "object" && !Array.isArray(data16)){
for(const key5 in data16){
const _errs37 = errors;
if(typeof key5 === "string"){
if(!pattern2.test(key5)){
const err31 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key5};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
var valid15 = _errs37 === errors;
if(!valid15){
const err32 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/propertyNames",keyword:"propertyNames",params:{propertyName: key5},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
}
else {
const err33 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
if(data.space !== undefined){
let data17 = data.space;
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
if(data17.grid === undefined){
const err34 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "grid"},message:"must have required property '"+"grid"+"'"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
for(const key6 in data17){
if(!(func2.call(schema6.properties.space.properties, key6))){
const err35 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
if(data17.grid !== undefined){
let data18 = data17.grid;
if(!((data18 === "square") || (data18 === "none"))){
const err36 = {instancePath:instancePath+"/space/grid",schemaPath:"#/properties/space/properties/grid/enum",keyword:"enum",params:{allowedValues: schema6.properties.space.properties.grid.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
}
if(data17.adjacency !== undefined){
let data19 = data17.adjacency;
if(!((data19 === 4) || (data19 === 8))){
const err37 = {instancePath:instancePath+"/space/adjacency",schemaPath:"#/properties/space/properties/adjacency/enum",keyword:"enum",params:{allowedValues: schema6.properties.space.properties.adjacency.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
if(data17.corners !== undefined){
let data20 = data17.corners;
if(!((data20 === "open") || (data20 === "closed"))){
const err38 = {instancePath:instancePath+"/space/corners",schemaPath:"#/properties/space/properties/corners/enum",keyword:"enum",params:{allowedValues: schema6.properties.space.properties.corners.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
}
if(data17.unit !== undefined){
let data21 = data17.unit;
if(!((typeof data21 == "number") && (!(data21 % 1) && !isNaN(data21)))){
const err39 = {instancePath:instancePath+"/space/unit",schemaPath:"#/properties/space/properties/unit/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
if(typeof data21 == "number"){
if(data21 < 1 || isNaN(data21)){
const err40 = {instancePath:instancePath+"/space/unit",schemaPath:"#/properties/space/properties/unit/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
if(data17.increment !== undefined){
let data22 = data17.increment;
if(!((typeof data22 == "number") && (!(data22 % 1) && !isNaN(data22)))){
const err41 = {instancePath:instancePath+"/space/increment",schemaPath:"#/properties/space/properties/increment/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
if(typeof data22 == "number"){
if(data22 < 1 || isNaN(data22)){
const err42 = {instancePath:instancePath+"/space/increment",schemaPath:"#/properties/space/properties/increment/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
}
if(data17.vertical !== undefined){
if(typeof data17.vertical !== "boolean"){
const err43 = {instancePath:instancePath+"/space/vertical",schemaPath:"#/properties/space/properties/vertical/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
if(data17.width !== undefined){
let data24 = data17.width;
if(!((typeof data24 == "number") && (!(data24 % 1) && !isNaN(data24)))){
const err44 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
if(typeof data24 == "number"){
if(data24 < 1 || isNaN(data24)){
const err45 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
}
if(data17.height !== undefined){
let data25 = data17.height;
if(!((typeof data25 == "number") && (!(data25 % 1) && !isNaN(data25)))){
const err46 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
if(typeof data25 == "number"){
if(data25 < 1 || isNaN(data25)){
const err47 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
}
if(data17.layers !== undefined){
let data26 = data17.layers;
if(data26 && typeof data26 == "object" && !Array.isArray(data26)){
for(const key7 in data26){
const _errs57 = errors;
if(typeof key7 === "string"){
if(!pattern2.test(key7)){
const err48 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key7};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
var valid17 = _errs57 === errors;
if(!valid17){
const err49 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/propertyNames",keyword:"propertyNames",params:{propertyName: key7},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
for(const key8 in data26){
let data27 = data26[key8];
if(data27 && typeof data27 == "object" && !Array.isArray(data27)){
if(data27.type === undefined){
const err50 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
if(data27.default === undefined){
const err51 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/required",keyword:"required",params:{missingProperty: "default"},message:"must have required property '"+"default"+"'"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
for(const key9 in data27){
if(!(((((key9 === "type") || (key9 === "default")) || (key9 === "mutable")) || (key9 === "doc")) || (key9 === "public"))){
const err52 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
if(data27.type !== undefined){
if(typeof data27.type !== "string"){
const err53 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
if(data27.mutable !== undefined){
if(typeof data27.mutable !== "boolean"){
const err54 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/mutable",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/mutable/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
}
if(data27.doc !== undefined){
if(typeof data27.doc !== "string"){
const err55 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
}
if(data27.public !== undefined){
if(typeof data27.public !== "boolean"){
const err56 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/public",schemaPath:"#/properties/space/properties/layers/additionalProperties/properties/public/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
}
}
else {
const err57 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
}
else {
const err58 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
if(data17.blocksMove !== undefined){
if(!(validate25(data17.blocksMove, {instancePath:instancePath+"/space/blocksMove",parentData:data17,parentDataProperty:"blocksMove",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data17.blocksSight !== undefined){
if(!(validate25(data17.blocksSight, {instancePath:instancePath+"/space/blocksSight",parentData:data17,parentDataProperty:"blocksSight",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data17.size !== undefined){
let data34 = data17.size;
if(data34 && typeof data34 == "object" && !Array.isArray(data34)){
for(const key10 in data34){
if(!((key10 === "min") || (key10 === "max"))){
const err59 = {instancePath:instancePath+"/space/size",schemaPath:"#/properties/space/properties/size/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
if(data34.min !== undefined){
let data35 = data34.min;
if(Array.isArray(data35)){
if(data35.length > 3){
const err60 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
if(data35.length < 2){
const err61 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
const len4 = data35.length;
for(let i6=0; i6<len4; i6++){
let data36 = data35[i6];
if(!((typeof data36 == "number") && (!(data36 % 1) && !isNaN(data36)))){
const err62 = {instancePath:instancePath+"/space/size/min/" + i6,schemaPath:"#/properties/space/properties/size/properties/min/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
if(typeof data36 == "number"){
if(data36 < 1 || isNaN(data36)){
const err63 = {instancePath:instancePath+"/space/size/min/" + i6,schemaPath:"#/properties/space/properties/size/properties/min/items/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
}
}
else {
const err64 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
}
if(data34.max !== undefined){
let data37 = data34.max;
if(Array.isArray(data37)){
if(data37.length > 3){
const err65 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
if(data37.length < 2){
const err66 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
const len5 = data37.length;
for(let i7=0; i7<len5; i7++){
let data38 = data37[i7];
if(!((typeof data38 == "number") && (!(data38 % 1) && !isNaN(data38)))){
const err67 = {instancePath:instancePath+"/space/size/max/" + i7,schemaPath:"#/properties/space/properties/size/properties/max/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
if(typeof data38 == "number"){
if(data38 < 1 || isNaN(data38)){
const err68 = {instancePath:instancePath+"/space/size/max/" + i7,schemaPath:"#/properties/space/properties/size/properties/max/items/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
}
}
}
else {
const err69 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
}
}
else {
const err70 = {instancePath:instancePath+"/space/size",schemaPath:"#/properties/space/properties/size/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
if(data17.checks !== undefined){
let data39 = data17.checks;
if(Array.isArray(data39)){
const len6 = data39.length;
for(let i8=0; i8<len6; i8++){
let data40 = data39[i8];
if(data40 && typeof data40 == "object" && !Array.isArray(data40)){
if(data40.that === undefined){
const err71 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/required",keyword:"required",params:{missingProperty: "that"},message:"must have required property '"+"that"+"'"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
if(data40.message === undefined){
const err72 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/required",keyword:"required",params:{missingProperty: "message"},message:"must have required property '"+"message"+"'"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
for(const key11 in data40){
if(!((key11 === "that") || (key11 === "message"))){
const err73 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
}
if(data40.that !== undefined){
if(!(validate25(data40.that, {instancePath:instancePath+"/space/checks/" + i8+"/that",parentData:data40,parentDataProperty:"that",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data40.message !== undefined){
if(typeof data40.message !== "string"){
const err74 = {instancePath:instancePath+"/space/checks/" + i8+"/message",schemaPath:"#/properties/space/properties/checks/items/properties/message/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err74];
}
else {
vErrors.push(err74);
}
errors++;
}
}
}
else {
const err75 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
}
}
else {
const err76 = {instancePath:instancePath+"/space/checks",schemaPath:"#/properties/space/properties/checks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
}
if(data17.places !== undefined){
let data43 = data17.places;
if(Array.isArray(data43)){
const len7 = data43.length;
for(let i9=0; i9<len7; i9++){
if(!(validate22(data43[i9], {instancePath:instancePath+"/space/places/" + i9,parentData:data43,parentDataProperty:i9,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
let i10 = data43.length;
let j2;
if(i10 > 1){
outer1:
for(;i10--;){
for(j2 = i10; j2--;){
if(func0(data43[i10], data43[j2])){
const err77 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/uniqueItems",keyword:"uniqueItems",params:{i: i10, j: j2},message:"must NOT have duplicate items (items ## "+j2+" and "+i10+" are identical)"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
break outer1;
}
}
}
}
}
else {
const err78 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
}
if(data17.map !== undefined){
let data45 = data17.map;
if(data45 && typeof data45 == "object" && !Array.isArray(data45)){
if(data45.standard === undefined){
const err79 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/required",keyword:"required",params:{missingProperty: "standard"},message:"must have required property '"+"standard"+"'"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
for(const key12 in data45){
if(!((key12 === "standard") || (key12 === "only"))){
const err80 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
if(data45.standard !== undefined){
let data46 = data45.standard;
if(typeof data46 === "string"){
if(!pattern0.test(data46)){
const err81 = {instancePath:instancePath+"/space/map/standard",schemaPath:"#/properties/space/properties/map/properties/standard/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
}
else {
const err82 = {instancePath:instancePath+"/space/map/standard",schemaPath:"#/properties/space/properties/map/properties/standard/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
}
if(data45.only !== undefined){
if(typeof data45.only !== "boolean"){
const err83 = {instancePath:instancePath+"/space/map/only",schemaPath:"#/properties/space/properties/map/properties/only/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
}
}
else {
const err84 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
}
if(data17.levels !== undefined){
let data48 = data17.levels;
if(!((typeof data48 == "number") && (!(data48 % 1) && !isNaN(data48)))){
const err85 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
if(typeof data48 == "number"){
if(data48 < 1 || isNaN(data48)){
const err86 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
}
}
else {
const err87 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
}
if(data.globals !== undefined){
let data49 = data.globals;
if(data49 && typeof data49 == "object" && !Array.isArray(data49)){
for(const key13 in data49){
const _errs105 = errors;
if(typeof key13 === "string"){
if(!pattern2.test(key13)){
const err88 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key13};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
}
var valid32 = _errs105 === errors;
if(!valid32){
const err89 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/propertyNames",keyword:"propertyNames",params:{propertyName: key13},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
}
for(const key14 in data49){
let data50 = data49[key14];
if((typeof data50 !== "string") && (!(data50 && typeof data50 == "object" && !Array.isArray(data50)))){
const err90 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/type",keyword:"type",params:{type: schema6.properties.globals.additionalProperties.type},message:"must be string,object"};
if(vErrors === null){
vErrors = [err90];
}
else {
vErrors.push(err90);
}
errors++;
}
if(data50 && typeof data50 == "object" && !Array.isArray(data50)){
if(data50.type === undefined){
const err91 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
for(const key15 in data50){
if(!(((((key15 === "type") || (key15 === "default")) || (key15 === "init")) || (key15 === "visible")) || (key15 === "doc"))){
const err92 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key15},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
if(data50.type !== undefined){
if(typeof data50.type !== "string"){
const err93 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/globals/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
}
if(data50.init !== undefined){
let data52 = data50.init;
if(((typeof data52 !== "string") && (!(typeof data52 == "number"))) && (typeof data52 !== "boolean")){
const err94 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/init",schemaPath:"#/properties/globals/additionalProperties/properties/init/type",keyword:"type",params:{type: schema6.properties.globals.additionalProperties.properties.init.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
}
if(data50.visible !== undefined){
let data53 = data50.visible;
if((((typeof data53 !== "string") && (!(typeof data53 == "number"))) && (typeof data53 !== "boolean")) && (!(data53 && typeof data53 == "object" && !Array.isArray(data53)))){
const err95 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/properties/visible/type",keyword:"type",params:{type: schema6.properties.globals.additionalProperties.properties.visible.type},message:"must be string,number,boolean,object"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
if(data53 && typeof data53 == "object" && !Array.isArray(data53)){
for(const key16 in data53){
const _errs116 = errors;
if(typeof key16 === "string"){
if(!pattern2.test(key16)){
const err96 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/properties/visible/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key16};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
}
var valid35 = _errs116 === errors;
if(!valid35){
const err97 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/properties/visible/propertyNames",keyword:"propertyNames",params:{propertyName: key16},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
}
for(const key17 in data53){
let data54 = data53[key17];
if(((typeof data54 !== "string") && (!(typeof data54 == "number"))) && (typeof data54 !== "boolean")){
const err98 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key17.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/properties/visible/additionalProperties/type",keyword:"type",params:{type: schema6.properties.globals.additionalProperties.properties.visible.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
}
}
if(data50.doc !== undefined){
if(typeof data50.doc !== "string"){
const err99 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/globals/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
}
}
}
}
else {
const err100 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
}
if(data.kinds !== undefined){
let data56 = data.kinds;
if(data56 && typeof data56 == "object" && !Array.isArray(data56)){
for(const key18 in data56){
const _errs124 = errors;
if(typeof key18 === "string"){
if(!pattern2.test(key18)){
const err101 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key18};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
}
var valid37 = _errs124 === errors;
if(!valid37){
const err102 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/propertyNames",keyword:"propertyNames",params:{propertyName: key18},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
}
for(const key19 in data56){
let data57 = data56[key19];
if(data57 && typeof data57 == "object" && !Array.isArray(data57)){
for(const key20 in data57){
if(!(((((((key20 === "doc") || (key20 === "agent")) || (key20 === "visible")) || (key20 === "fields")) || (key20 === "derived")) || (key20 === "checks")) || (key20 === "public"))){
const err103 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key20},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
}
if(data57.doc !== undefined){
if(typeof data57.doc !== "string"){
const err104 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
}
if(data57.agent !== undefined){
let data59 = data57.agent;
if(data59 && typeof data59 == "object" && !Array.isArray(data59)){
if(data59.seat === undefined){
const err105 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/required",keyword:"required",params:{missingProperty: "seat"},message:"must have required property '"+"seat"+"'"};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
for(const key21 in data59){
if(!((key21 === "seat") || (key21 === "archetype"))){
const err106 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key21},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
}
if(data59.seat !== undefined){
if(!(validate22(data59.seat, {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/seat",parentData:data59,parentDataProperty:"seat",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data59.archetype !== undefined){
if(!(validate25(data59.archetype, {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/archetype",parentData:data59,parentDataProperty:"archetype",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err107 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
}
if(data57.visible !== undefined){
let data62 = data57.visible;
if((((typeof data62 !== "string") && (!(typeof data62 == "number"))) && (typeof data62 !== "boolean")) && (!(data62 && typeof data62 == "object" && !Array.isArray(data62)))){
const err108 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.visible.type},message:"must be string,number,boolean,object"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
if(data62 && typeof data62 == "object" && !Array.isArray(data62)){
for(const key22 in data62){
const _errs138 = errors;
if(typeof key22 === "string"){
if(!pattern2.test(key22)){
const err109 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key22};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
}
var valid41 = _errs138 === errors;
if(!valid41){
const err110 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/propertyNames",keyword:"propertyNames",params:{propertyName: key22},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err110];
}
else {
vErrors.push(err110);
}
errors++;
}
}
for(const key23 in data62){
let data63 = data62[key23];
if(((typeof data63 !== "string") && (!(typeof data63 == "number"))) && (typeof data63 !== "boolean")){
const err111 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key23.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/visible/additionalProperties/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.visible.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
}
}
}
if(data57.fields !== undefined){
let data64 = data57.fields;
if(data64 && typeof data64 == "object" && !Array.isArray(data64)){
for(const key24 in data64){
const _errs144 = errors;
if(typeof key24 === "string"){
if(!pattern2.test(key24)){
const err112 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key24};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
}
var valid43 = _errs144 === errors;
if(!valid43){
const err113 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/propertyNames",keyword:"propertyNames",params:{propertyName: key24},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err113];
}
else {
vErrors.push(err113);
}
errors++;
}
}
for(const key25 in data64){
let data65 = data64[key25];
if((typeof data65 !== "string") && (!(data65 && typeof data65 == "object" && !Array.isArray(data65)))){
const err114 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.type},message:"must be string,object"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
if(data65 && typeof data65 == "object" && !Array.isArray(data65)){
if(data65.type === undefined){
const err115 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
for(const key26 in data65){
if(!((((((key26 === "type") || (key26 === "default")) || (key26 === "init")) || (key26 === "visible")) || (key26 === "doc")) || (key26 === "public"))){
const err116 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key26},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
}
if(data65.type !== undefined){
if(typeof data65.type !== "string"){
const err117 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err117];
}
else {
vErrors.push(err117);
}
errors++;
}
}
if(data65.init !== undefined){
let data67 = data65.init;
if(((typeof data67 !== "string") && (!(typeof data67 == "number"))) && (typeof data67 !== "boolean")){
const err118 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/init",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/init/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.init.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err118];
}
else {
vErrors.push(err118);
}
errors++;
}
}
if(data65.visible !== undefined){
let data68 = data65.visible;
if((((typeof data68 !== "string") && (!(typeof data68 == "number"))) && (typeof data68 !== "boolean")) && (!(data68 && typeof data68 == "object" && !Array.isArray(data68)))){
const err119 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.visible.type},message:"must be string,number,boolean,object"};
if(vErrors === null){
vErrors = [err119];
}
else {
vErrors.push(err119);
}
errors++;
}
if(data68 && typeof data68 == "object" && !Array.isArray(data68)){
for(const key27 in data68){
const _errs155 = errors;
if(typeof key27 === "string"){
if(!pattern2.test(key27)){
const err120 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key27};
if(vErrors === null){
vErrors = [err120];
}
else {
vErrors.push(err120);
}
errors++;
}
}
var valid46 = _errs155 === errors;
if(!valid46){
const err121 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/propertyNames",keyword:"propertyNames",params:{propertyName: key27},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err121];
}
else {
vErrors.push(err121);
}
errors++;
}
}
for(const key28 in data68){
let data69 = data68[key28];
if(((typeof data69 !== "string") && (!(typeof data69 == "number"))) && (typeof data69 !== "boolean")){
const err122 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key28.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/additionalProperties/type",keyword:"type",params:{type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.visible.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err122];
}
else {
vErrors.push(err122);
}
errors++;
}
}
}
}
if(data65.doc !== undefined){
if(typeof data65.doc !== "string"){
const err123 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err123];
}
else {
vErrors.push(err123);
}
errors++;
}
}
if(data65.public !== undefined){
if(typeof data65.public !== "boolean"){
const err124 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/public",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/public/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err124];
}
else {
vErrors.push(err124);
}
errors++;
}
}
}
}
}
else {
const err125 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err125];
}
else {
vErrors.push(err125);
}
errors++;
}
}
if(data57.derived !== undefined){
let data72 = data57.derived;
if(data72 && typeof data72 == "object" && !Array.isArray(data72)){
for(const key29 in data72){
const _errs165 = errors;
if(typeof key29 === "string"){
if(!pattern2.test(key29)){
const err126 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key29};
if(vErrors === null){
vErrors = [err126];
}
else {
vErrors.push(err126);
}
errors++;
}
}
var valid48 = _errs165 === errors;
if(!valid48){
const err127 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/propertyNames",keyword:"propertyNames",params:{propertyName: key29},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err127];
}
else {
vErrors.push(err127);
}
errors++;
}
}
for(const key30 in data72){
let data73 = data72[key30];
if(data73 && typeof data73 == "object" && !Array.isArray(data73)){
if(data73.type === undefined){
const err128 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err128];
}
else {
vErrors.push(err128);
}
errors++;
}
if(data73.value === undefined){
const err129 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/required",keyword:"required",params:{missingProperty: "value"},message:"must have required property '"+"value"+"'"};
if(vErrors === null){
vErrors = [err129];
}
else {
vErrors.push(err129);
}
errors++;
}
for(const key31 in data73){
if(!((((key31 === "type") || (key31 === "value")) || (key31 === "each")) || (key31 === "doc"))){
const err130 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key31},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err130];
}
else {
vErrors.push(err130);
}
errors++;
}
}
if(data73.type !== undefined){
if(typeof data73.type !== "string"){
const err131 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err131];
}
else {
vErrors.push(err131);
}
errors++;
}
}
if(data73.value !== undefined){
if(!(validate25(data73.value, {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/value",parentData:data73,parentDataProperty:"value",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data73.each !== undefined){
if(!(validate22(data73.each, {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/each",parentData:data73,parentDataProperty:"each",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data73.doc !== undefined){
if(typeof data73.doc !== "string"){
const err132 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
const err133 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err133];
}
else {
vErrors.push(err133);
}
errors++;
}
}
}
else {
const err134 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err134];
}
else {
vErrors.push(err134);
}
errors++;
}
}
if(data57.checks !== undefined){
let data78 = data57.checks;
if(Array.isArray(data78)){
const len8 = data78.length;
for(let i11=0; i11<len8; i11++){
let data79 = data78[i11];
if(data79 && typeof data79 == "object" && !Array.isArray(data79)){
if(data79.that === undefined){
const err135 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/required",keyword:"required",params:{missingProperty: "that"},message:"must have required property '"+"that"+"'"};
if(vErrors === null){
vErrors = [err135];
}
else {
vErrors.push(err135);
}
errors++;
}
if(data79.message === undefined){
const err136 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/required",keyword:"required",params:{missingProperty: "message"},message:"must have required property '"+"message"+"'"};
if(vErrors === null){
vErrors = [err136];
}
else {
vErrors.push(err136);
}
errors++;
}
for(const key32 in data79){
if(!((key32 === "that") || (key32 === "message"))){
const err137 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key32},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err137];
}
else {
vErrors.push(err137);
}
errors++;
}
}
if(data79.that !== undefined){
if(!(validate25(data79.that, {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11+"/that",parentData:data79,parentDataProperty:"that",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data79.message !== undefined){
if(typeof data79.message !== "string"){
const err138 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11+"/message",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/properties/message/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err138];
}
else {
vErrors.push(err138);
}
errors++;
}
}
}
else {
const err139 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err139];
}
else {
vErrors.push(err139);
}
errors++;
}
}
}
else {
const err140 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err140];
}
else {
vErrors.push(err140);
}
errors++;
}
}
if(data57.public !== undefined){
if(typeof data57.public !== "boolean"){
const err141 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/public",schemaPath:"#/properties/kinds/additionalProperties/properties/public/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err141];
}
else {
vErrors.push(err141);
}
errors++;
}
}
}
else {
const err142 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err143 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err143];
}
else {
vErrors.push(err143);
}
errors++;
}
}
if(data.relations !== undefined){
let data83 = data.relations;
if(data83 && typeof data83 == "object" && !Array.isArray(data83)){
for(const key33 in data83){
const _errs188 = errors;
if(typeof key33 === "string"){
if(!pattern2.test(key33)){
const err144 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key33};
if(vErrors === null){
vErrors = [err144];
}
else {
vErrors.push(err144);
}
errors++;
}
}
var valid54 = _errs188 === errors;
if(!valid54){
const err145 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/propertyNames",keyword:"propertyNames",params:{propertyName: key33},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err145];
}
else {
vErrors.push(err145);
}
errors++;
}
}
for(const key34 in data83){
let data84 = data83[key34];
if(data84 && typeof data84 == "object" && !Array.isArray(data84)){
if(data84.from === undefined){
const err146 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err146];
}
else {
vErrors.push(err146);
}
errors++;
}
if(data84.to === undefined){
const err147 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err147];
}
else {
vErrors.push(err147);
}
errors++;
}
for(const key35 in data84){
if(!((((key35 === "from") || (key35 === "to")) || (key35 === "inverse")) || (key35 === "doc"))){
const err148 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key35},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err148];
}
else {
vErrors.push(err148);
}
errors++;
}
}
if(data84.from !== undefined){
if(!(validate22(data84.from, {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/from",parentData:data84,parentDataProperty:"from",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data84.to !== undefined){
if(!(validate22(data84.to, {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/to",parentData:data84,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data84.inverse !== undefined){
if(!(validate22(data84.inverse, {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/inverse",parentData:data84,parentDataProperty:"inverse",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data84.doc !== undefined){
if(typeof data84.doc !== "string"){
const err149 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/relations/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err149];
}
else {
vErrors.push(err149);
}
errors++;
}
}
}
else {
const err150 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err151 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err151];
}
else {
vErrors.push(err151);
}
errors++;
}
}
if(data.signals !== undefined){
let data89 = data.signals;
if(data89 && typeof data89 == "object" && !Array.isArray(data89)){
for(const key36 in data89){
const _errs200 = errors;
if(typeof key36 === "string"){
if(!pattern16.test(key36)){
const err152 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"+"\"",propertyName:key36};
if(vErrors === null){
vErrors = [err152];
}
else {
vErrors.push(err152);
}
errors++;
}
}
var valid57 = _errs200 === errors;
if(!valid57){
const err153 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/propertyNames",keyword:"propertyNames",params:{propertyName: key36},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err153];
}
else {
vErrors.push(err153);
}
errors++;
}
}
for(const key37 in data89){
let data90 = data89[key37];
if(data90 && typeof data90 == "object" && !Array.isArray(data90)){
for(const key38 in data90){
if(!(((key38 === "params") || (key38 === "doc")) || (key38 === "returns"))){
const err154 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key38},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err154];
}
else {
vErrors.push(err154);
}
errors++;
}
}
if(data90.params !== undefined){
if(!(validate38(data90.params, {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",parentData:data90,parentDataProperty:"params",rootData}))){
vErrors = vErrors === null ? validate38.errors : vErrors.concat(validate38.errors);
errors = vErrors.length;
}
}
if(data90.doc !== undefined){
if(typeof data90.doc !== "string"){
const err155 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/signals/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err155];
}
else {
vErrors.push(err155);
}
errors++;
}
}
if(data90.returns !== undefined){
if(!(validate38(data90.returns, {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",parentData:data90,parentDataProperty:"returns",rootData}))){
vErrors = vErrors === null ? validate38.errors : vErrors.concat(validate38.errors);
errors = vErrors.length;
}
}
}
else {
const err156 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err156];
}
else {
vErrors.push(err156);
}
errors++;
}
}
}
else {
const err157 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err157];
}
else {
vErrors.push(err157);
}
errors++;
}
}
if(data.reactions !== undefined){
let data94 = data.reactions;
if(Array.isArray(data94)){
const len9 = data94.length;
for(let i12=0; i12<len9; i12++){
let data95 = data94[i12];
if(data95 && typeof data95 == "object" && !Array.isArray(data95)){
if(data95.on === undefined){
const err158 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/required",keyword:"required",params:{missingProperty: "on"},message:"must have required property '"+"on"+"'"};
if(vErrors === null){
vErrors = [err158];
}
else {
vErrors.push(err158);
}
errors++;
}
if(data95.do === undefined){
const err159 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err159];
}
else {
vErrors.push(err159);
}
errors++;
}
for(const key39 in data95){
if(!((((key39 === "on") || (key39 === "when")) || (key39 === "do")) || (key39 === "doc"))){
const err160 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key39},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err160];
}
else {
vErrors.push(err160);
}
errors++;
}
}
if(data95.on !== undefined){
let data96 = data95.on;
if(typeof data96 === "string"){
if(!pattern16.test(data96)){
const err161 = {instancePath:instancePath+"/reactions/" + i12+"/on",schemaPath:"#/properties/reactions/items/properties/on/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"+"\""};
if(vErrors === null){
vErrors = [err161];
}
else {
vErrors.push(err161);
}
errors++;
}
}
else {
const err162 = {instancePath:instancePath+"/reactions/" + i12+"/on",schemaPath:"#/properties/reactions/items/properties/on/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err162];
}
else {
vErrors.push(err162);
}
errors++;
}
}
if(data95.when !== undefined){
if(!(validate25(data95.when, {instancePath:instancePath+"/reactions/" + i12+"/when",parentData:data95,parentDataProperty:"when",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data95.do !== undefined){
let data98 = data95.do;
if(Array.isArray(data98)){
const len10 = data98.length;
for(let i13=0; i13<len10; i13++){
if(!(validate42(data98[i13], {instancePath:instancePath+"/reactions/" + i12+"/do/" + i13,parentData:data98,parentDataProperty:i13,rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
const err163 = {instancePath:instancePath+"/reactions/" + i12+"/do",schemaPath:"#/properties/reactions/items/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err163];
}
else {
vErrors.push(err163);
}
errors++;
}
}
if(data95.doc !== undefined){
if(typeof data95.doc !== "string"){
const err164 = {instancePath:instancePath+"/reactions/" + i12+"/doc",schemaPath:"#/properties/reactions/items/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err164];
}
else {
vErrors.push(err164);
}
errors++;
}
}
}
else {
const err165 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err165];
}
else {
vErrors.push(err165);
}
errors++;
}
}
}
else {
const err166 = {instancePath:instancePath+"/reactions",schemaPath:"#/properties/reactions/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err166];
}
else {
vErrors.push(err166);
}
errors++;
}
}
if(data.procedures !== undefined){
let data101 = data.procedures;
if(data101 && typeof data101 == "object" && !Array.isArray(data101)){
for(const key40 in data101){
const _errs224 = errors;
if(typeof key40 === "string"){
if(!pattern2.test(key40)){
const err167 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key40};
if(vErrors === null){
vErrors = [err167];
}
else {
vErrors.push(err167);
}
errors++;
}
}
var valid65 = _errs224 === errors;
if(!valid65){
const err168 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/propertyNames",keyword:"propertyNames",params:{propertyName: key40},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err168];
}
else {
vErrors.push(err168);
}
errors++;
}
}
for(const key41 in data101){
let data102 = data101[key41];
if(data102 && typeof data102 == "object" && !Array.isArray(data102)){
if(data102.do === undefined){
const err169 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err169];
}
else {
vErrors.push(err169);
}
errors++;
}
for(const key42 in data102){
if(!((((key42 === "params") || (key42 === "returns")) || (key42 === "do")) || (key42 === "doc"))){
const err170 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key42},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err170];
}
else {
vErrors.push(err170);
}
errors++;
}
}
if(data102.params !== undefined){
if(!(validate38(data102.params, {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",parentData:data102,parentDataProperty:"params",rootData}))){
vErrors = vErrors === null ? validate38.errors : vErrors.concat(validate38.errors);
errors = vErrors.length;
}
}
if(data102.returns !== undefined){
if(!(validate38(data102.returns, {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",parentData:data102,parentDataProperty:"returns",rootData}))){
vErrors = vErrors === null ? validate38.errors : vErrors.concat(validate38.errors);
errors = vErrors.length;
}
}
if(data102.do !== undefined){
let data105 = data102.do;
if(Array.isArray(data105)){
const len11 = data105.length;
for(let i14=0; i14<len11; i14++){
if(!(validate42(data105[i14], {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/do/" + i14,parentData:data105,parentDataProperty:i14,rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
const err171 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/do",schemaPath:"#/properties/procedures/additionalProperties/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err171];
}
else {
vErrors.push(err171);
}
errors++;
}
}
if(data102.doc !== undefined){
if(typeof data102.doc !== "string"){
const err172 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/procedures/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err172];
}
else {
vErrors.push(err172);
}
errors++;
}
}
}
else {
const err173 = {instancePath:instancePath+"/procedures/" + key41.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err173];
}
else {
vErrors.push(err173);
}
errors++;
}
}
}
else {
const err174 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err174];
}
else {
vErrors.push(err174);
}
errors++;
}
}
if(data.intents !== undefined){
let data108 = data.intents;
if(data108 && typeof data108 == "object" && !Array.isArray(data108)){
for(const key43 in data108){
const _errs238 = errors;
if(typeof key43 === "string"){
if(!pattern2.test(key43)){
const err175 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key43};
if(vErrors === null){
vErrors = [err175];
}
else {
vErrors.push(err175);
}
errors++;
}
}
var valid70 = _errs238 === errors;
if(!valid70){
const err176 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/propertyNames",keyword:"propertyNames",params:{propertyName: key43},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err176];
}
else {
vErrors.push(err176);
}
errors++;
}
}
for(const key44 in data108){
let data109 = data108[key44];
if(data109 && typeof data109 == "object" && !Array.isArray(data109)){
if(data109.effects === undefined){
const err177 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/required",keyword:"required",params:{missingProperty: "effects"},message:"must have required property '"+"effects"+"'"};
if(vErrors === null){
vErrors = [err177];
}
else {
vErrors.push(err177);
}
errors++;
}
if(data109.actor === undefined){
const err178 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/required",keyword:"required",params:{missingProperty: "actor"},message:"must have required property '"+"actor"+"'"};
if(vErrors === null){
vErrors = [err178];
}
else {
vErrors.push(err178);
}
errors++;
}
for(const key45 in data109){
if(!((((((key45 === "doc") || (key45 === "params")) || (key45 === "gate")) || (key45 === "effects")) || (key45 === "actor")) || (key45 === "returns"))){
const err179 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key45},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err179];
}
else {
vErrors.push(err179);
}
errors++;
}
}
if(data109.doc !== undefined){
if(typeof data109.doc !== "string"){
const err180 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/intents/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err180];
}
else {
vErrors.push(err180);
}
errors++;
}
}
if(data109.params !== undefined){
let data111 = data109.params;
if(data111 && typeof data111 == "object" && !Array.isArray(data111)){
for(const key46 in data111){
const _errs247 = errors;
if(typeof key46 === "string"){
if(!pattern2.test(key46)){
const err181 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key46};
if(vErrors === null){
vErrors = [err181];
}
else {
vErrors.push(err181);
}
errors++;
}
}
var valid73 = _errs247 === errors;
if(!valid73){
const err182 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key46},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err182];
}
else {
vErrors.push(err182);
}
errors++;
}
}
for(const key47 in data111){
let data112 = data111[key47];
const _errs250 = errors;
let valid75 = false;
const _errs251 = errors;
if(typeof data112 !== "string"){
const err183 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/0/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err183];
}
else {
vErrors.push(err183);
}
errors++;
}
var _valid0 = _errs251 === errors;
valid75 = valid75 || _valid0;
if(!valid75){
const _errs253 = errors;
if(data112 && typeof data112 == "object" && !Array.isArray(data112)){
if(data112.type === undefined){
const err184 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err184];
}
else {
vErrors.push(err184);
}
errors++;
}
for(const key48 in data112){
if(!((((key48 === "type") || (key48 === "in")) || (key48 === "range")) || (key48 === "contact"))){
const err185 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key48},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err185];
}
else {
vErrors.push(err185);
}
errors++;
}
}
if(data112.type !== undefined){
if(typeof data112.type !== "string"){
const err186 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err186];
}
else {
vErrors.push(err186);
}
errors++;
}
}
if(data112.in !== undefined){
if(!(validate25(data112.in, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/in",parentData:data112,parentDataProperty:"in",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data112.range !== undefined){
let data115 = data112.range;
if(data115 && typeof data115 == "object" && !Array.isArray(data115)){
if(data115.min === undefined){
const err187 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required",keyword:"required",params:{missingProperty: "min"},message:"must have required property '"+"min"+"'"};
if(vErrors === null){
vErrors = [err187];
}
else {
vErrors.push(err187);
}
errors++;
}
if(data115.max === undefined){
const err188 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required",keyword:"required",params:{missingProperty: "max"},message:"must have required property '"+"max"+"'"};
if(vErrors === null){
vErrors = [err188];
}
else {
vErrors.push(err188);
}
errors++;
}
for(const key49 in data115){
if(!(((key49 === "min") || (key49 === "max")) || (key49 === "step"))){
const err189 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key49},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err189];
}
else {
vErrors.push(err189);
}
errors++;
}
}
if(data115.min !== undefined){
if(!(validate25(data115.min, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/min",parentData:data115,parentDataProperty:"min",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data115.max !== undefined){
if(!(validate25(data115.max, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/max",parentData:data115,parentDataProperty:"max",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data115.step !== undefined){
if(!(validate25(data115.step, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/step",parentData:data115,parentDataProperty:"step",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err190 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err190];
}
else {
vErrors.push(err190);
}
errors++;
}
}
if(data112.contact !== undefined){
if(!(validate22(data112.contact, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1")+"/contact",parentData:data112,parentDataProperty:"contact",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
}
else {
const err191 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err191];
}
else {
vErrors.push(err191);
}
errors++;
}
var _valid0 = _errs253 === errors;
valid75 = valid75 || _valid0;
}
if(!valid75){
const err192 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key47.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err192];
}
else {
vErrors.push(err192);
}
errors++;
}
else {
errors = _errs250;
if(vErrors !== null){
if(_errs250){
vErrors.length = _errs250;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err193 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err193];
}
else {
vErrors.push(err193);
}
errors++;
}
}
if(data109.gate !== undefined){
let data120 = data109.gate;
const _errs267 = errors;
let valid78 = false;
const _errs268 = errors;
if(!(validate25(data120, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",parentData:data109,parentDataProperty:"gate",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
var _valid1 = _errs268 === errors;
valid78 = valid78 || _valid1;
if(!valid78){
const _errs269 = errors;
if(Array.isArray(data120)){
const len12 = data120.length;
for(let i15=0; i15<len12; i15++){
if(!(validate25(data120[i15], {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate/" + i15,parentData:data120,parentDataProperty:i15,rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
const err194 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf/1/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err194];
}
else {
vErrors.push(err194);
}
errors++;
}
var _valid1 = _errs269 === errors;
valid78 = valid78 || _valid1;
}
if(!valid78){
const err195 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err195];
}
else {
vErrors.push(err195);
}
errors++;
}
else {
errors = _errs267;
if(vErrors !== null){
if(_errs267){
vErrors.length = _errs267;
}
else {
vErrors = null;
}
}
}
}
if(data109.effects !== undefined){
let data122 = data109.effects;
if(Array.isArray(data122)){
const len13 = data122.length;
for(let i16=0; i16<len13; i16++){
if(!(validate42(data122[i16], {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects/" + i16,parentData:data122,parentDataProperty:i16,rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
const err196 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects",schemaPath:"#/properties/intents/additionalProperties/properties/effects/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err196];
}
else {
vErrors.push(err196);
}
errors++;
}
}
if(data109.actor !== undefined){
if(!(validate22(data109.actor, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/actor",parentData:data109,parentDataProperty:"actor",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data109.returns !== undefined){
if(!(validate38(data109.returns, {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",parentData:data109,parentDataProperty:"returns",rootData}))){
vErrors = vErrors === null ? validate38.errors : vErrors.concat(validate38.errors);
errors = vErrors.length;
}
}
}
else {
const err197 = {instancePath:instancePath+"/intents/" + key44.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err197];
}
else {
vErrors.push(err197);
}
errors++;
}
}
}
else {
const err198 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err198];
}
else {
vErrors.push(err198);
}
errors++;
}
}
if(data.menus !== undefined){
let data126 = data.menus;
if(data126 && typeof data126 == "object" && !Array.isArray(data126)){
for(const key50 in data126){
const _errs279 = errors;
if(typeof key50 === "string"){
if(!pattern2.test(key50)){
const err199 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key50};
if(vErrors === null){
vErrors = [err199];
}
else {
vErrors.push(err199);
}
errors++;
}
}
var valid83 = _errs279 === errors;
if(!valid83){
const err200 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/propertyNames",keyword:"propertyNames",params:{propertyName: key50},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err200];
}
else {
vErrors.push(err200);
}
errors++;
}
}
for(const key51 in data126){
let data127 = data126[key51];
if(Array.isArray(data127)){
const len14 = data127.length;
for(let i17=0; i17<len14; i17++){
if(!(validate22(data127[i17], {instancePath:instancePath+"/menus/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i17,parentData:data127,parentDataProperty:i17,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
let i18 = data127.length;
let j3;
if(i18 > 1){
outer2:
for(;i18--;){
for(j3 = i18; j3--;){
if(func0(data127[i18], data127[j3])){
const err201 = {instancePath:instancePath+"/menus/" + key51.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/menus/additionalProperties/uniqueItems",keyword:"uniqueItems",params:{i: i18, j: j3},message:"must NOT have duplicate items (items ## "+j3+" and "+i18+" are identical)"};
if(vErrors === null){
vErrors = [err201];
}
else {
vErrors.push(err201);
}
errors++;
break outer2;
}
}
}
}
}
else {
const err202 = {instancePath:instancePath+"/menus/" + key51.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/menus/additionalProperties/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err202];
}
else {
vErrors.push(err202);
}
errors++;
}
}
}
else {
const err203 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err203];
}
else {
vErrors.push(err203);
}
errors++;
}
}
if(data.flow !== undefined){
let data129 = data.flow;
if(Array.isArray(data129)){
const len15 = data129.length;
for(let i19=0; i19<len15; i19++){
if(!(validate42(data129[i19], {instancePath:instancePath+"/flow/" + i19,parentData:data129,parentDataProperty:i19,rootData}))){
vErrors = vErrors === null ? validate42.errors : vErrors.concat(validate42.errors);
errors = vErrors.length;
}
}
}
else {
const err204 = {instancePath:instancePath+"/flow",schemaPath:"#/properties/flow/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err204];
}
else {
vErrors.push(err204);
}
errors++;
}
}
if(data.reports !== undefined){
let data131 = data.reports;
if(data131 && typeof data131 == "object" && !Array.isArray(data131)){
for(const key52 in data131){
const _errs289 = errors;
if(typeof key52 === "string"){
if(!pattern2.test(key52)){
const err205 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key52};
if(vErrors === null){
vErrors = [err205];
}
else {
vErrors.push(err205);
}
errors++;
}
}
var valid90 = _errs289 === errors;
if(!valid90){
const err206 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/propertyNames",keyword:"propertyNames",params:{propertyName: key52},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err206];
}
else {
vErrors.push(err206);
}
errors++;
}
}
for(const key53 in data131){
let data132 = data131[key53];
if(data132 && typeof data132 == "object" && !Array.isArray(data132)){
if(data132.fields === undefined){
const err207 = {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/required",keyword:"required",params:{missingProperty: "fields"},message:"must have required property '"+"fields"+"'"};
if(vErrors === null){
vErrors = [err207];
}
else {
vErrors.push(err207);
}
errors++;
}
for(const key54 in data132){
if(!(((key54 === "fields") || (key54 === "subject")) || (key54 === "recall"))){
const err208 = {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key54},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err208];
}
else {
vErrors.push(err208);
}
errors++;
}
}
if(data132.fields !== undefined){
if(!(validate38(data132.fields, {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",parentData:data132,parentDataProperty:"fields",rootData}))){
vErrors = vErrors === null ? validate38.errors : vErrors.concat(validate38.errors);
errors = vErrors.length;
}
}
if(data132.subject !== undefined){
if(!(validate22(data132.subject, {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/subject",parentData:data132,parentDataProperty:"subject",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data132.recall !== undefined){
if(false !== data132.recall){
const err209 = {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/recall",schemaPath:"#/properties/reports/additionalProperties/properties/recall/const",keyword:"const",params:{allowedValue: false},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err209];
}
else {
vErrors.push(err209);
}
errors++;
}
}
}
else {
const err210 = {instancePath:instancePath+"/reports/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/reports/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err210];
}
else {
vErrors.push(err210);
}
errors++;
}
}
}
else {
const err211 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err212 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err212];
}
else {
vErrors.push(err212);
}
errors++;
}
validate21.errors = vErrors;
return errors === 0;
}

export const extension = validate115;
const schema12 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"exprMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","extension","extends"],"properties":{"format":{"const":4},"extension":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"extends":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"uses":{"type":["object","array"]},"seats":{"type":["object","array"]},"enums":{"type":["object","array"]},"tables":{"type":["object","array"]},"space":{"type":["object","array"]},"globals":{"type":["object","array"]},"kinds":{"type":["object","array"]},"relations":{"type":["object","array"]},"signals":{"type":["object","array"]},"reactions":{"type":["object","array"]},"procedures":{"type":["object","array"]},"intents":{"type":["object","array"]},"menus":{"type":["object","array"]},"flow":{"type":["object","array"]},"reports":{"type":["object","array"]}}};

function validate115(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(data.extension === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "extension"},message:"must have required property '"+"extension"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.extends === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "extends"},message:"must have required property '"+"extends"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
for(const key0 in data){
if(!(func2.call(schema12.properties, key0))){
const err3 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err4 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.extension !== undefined){
let data1 = data.extension;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err5 = {instancePath:instancePath+"/extension",schemaPath:"#/properties/extension/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
if(data1.version === undefined){
const err6 = {instancePath:instancePath+"/extension",schemaPath:"#/properties/extension/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
for(const key1 in data1){
if(!(((key1 === "id") || (key1 === "version")) || (key1 === "title"))){
const err7 = {instancePath:instancePath+"/extension",schemaPath:"#/properties/extension/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
const err8 = {instancePath:instancePath+"/extension/id",schemaPath:"#/properties/extension/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
else {
const err9 = {instancePath:instancePath+"/extension/id",schemaPath:"#/properties/extension/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
if(data1.version !== undefined){
let data3 = data1.version;
if(typeof data3 === "string"){
if(!pattern1.test(data3)){
const err10 = {instancePath:instancePath+"/extension/version",schemaPath:"#/properties/extension/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
else {
const err11 = {instancePath:instancePath+"/extension/version",schemaPath:"#/properties/extension/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err12 = {instancePath:instancePath+"/extension/title",schemaPath:"#/properties/extension/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
}
else {
const err13 = {instancePath:instancePath+"/extension",schemaPath:"#/properties/extension/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data.extends !== undefined){
let data5 = data.extends;
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
if(data5.id === undefined){
const err14 = {instancePath:instancePath+"/extends",schemaPath:"#/properties/extends/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
if(data5.version === undefined){
const err15 = {instancePath:instancePath+"/extends",schemaPath:"#/properties/extends/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
for(const key2 in data5){
if(!((key2 === "id") || (key2 === "version"))){
const err16 = {instancePath:instancePath+"/extends",schemaPath:"#/properties/extends/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
if(data5.id !== undefined){
if(typeof data5.id !== "string"){
const err17 = {instancePath:instancePath+"/extends/id",schemaPath:"#/properties/extends/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
if(data5.version !== undefined){
let data7 = data5.version;
if(typeof data7 === "string"){
if(!pattern1.test(data7)){
const err18 = {instancePath:instancePath+"/extends/version",schemaPath:"#/properties/extends/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
else {
const err19 = {instancePath:instancePath+"/extends/version",schemaPath:"#/properties/extends/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
}
else {
const err20 = {instancePath:instancePath+"/extends",schemaPath:"#/properties/extends/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
if(data.uses !== undefined){
let data8 = data.uses;
if(!data8 || typeof data8 != "object"){
const err21 = {instancePath:instancePath+"/uses",schemaPath:"#/properties/uses/type",keyword:"type",params:{type: schema12.properties.uses.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
if(data.seats !== undefined){
let data9 = data.seats;
if(!data9 || typeof data9 != "object"){
const err22 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/type",keyword:"type",params:{type: schema12.properties.seats.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
if(data.enums !== undefined){
let data10 = data.enums;
if(!data10 || typeof data10 != "object"){
const err23 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/type",keyword:"type",params:{type: schema12.properties.enums.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
if(data.tables !== undefined){
let data11 = data.tables;
if(!data11 || typeof data11 != "object"){
const err24 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/type",keyword:"type",params:{type: schema12.properties.tables.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
if(data.space !== undefined){
let data12 = data.space;
if(!data12 || typeof data12 != "object"){
const err25 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/type",keyword:"type",params:{type: schema12.properties.space.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
if(data.globals !== undefined){
let data13 = data.globals;
if(!data13 || typeof data13 != "object"){
const err26 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/type",keyword:"type",params:{type: schema12.properties.globals.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.kinds !== undefined){
let data14 = data.kinds;
if(!data14 || typeof data14 != "object"){
const err27 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/type",keyword:"type",params:{type: schema12.properties.kinds.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
if(data.relations !== undefined){
let data15 = data.relations;
if(!data15 || typeof data15 != "object"){
const err28 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/type",keyword:"type",params:{type: schema12.properties.relations.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
if(data.signals !== undefined){
let data16 = data.signals;
if(!data16 || typeof data16 != "object"){
const err29 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/type",keyword:"type",params:{type: schema12.properties.signals.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
if(data.reactions !== undefined){
let data17 = data.reactions;
if(!data17 || typeof data17 != "object"){
const err30 = {instancePath:instancePath+"/reactions",schemaPath:"#/properties/reactions/type",keyword:"type",params:{type: schema12.properties.reactions.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
if(data.procedures !== undefined){
let data18 = data.procedures;
if(!data18 || typeof data18 != "object"){
const err31 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/type",keyword:"type",params:{type: schema12.properties.procedures.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
if(data.intents !== undefined){
let data19 = data.intents;
if(!data19 || typeof data19 != "object"){
const err32 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/type",keyword:"type",params:{type: schema12.properties.intents.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
if(data.menus !== undefined){
let data20 = data.menus;
if(!data20 || typeof data20 != "object"){
const err33 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/type",keyword:"type",params:{type: schema12.properties.menus.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
if(data.flow !== undefined){
let data21 = data.flow;
if(!data21 || typeof data21 != "object"){
const err34 = {instancePath:instancePath+"/flow",schemaPath:"#/properties/flow/type",keyword:"type",params:{type: schema12.properties.flow.type},message:"must be object,array"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
if(data.reports !== undefined){
let data22 = data.reports;
if(!data22 || typeof data22 != "object"){
const err35 = {instancePath:instancePath+"/reports",schemaPath:"#/properties/reports/type",keyword:"type",params:{type: schema12.properties.reports.type},message:"must be object,array"};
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
const err36 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
validate115.errors = vErrors;
return errors === 0;
}

export const kit = validate116;
const schema13 = {"$defs":{"effect":{"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"$ref":"#/$defs/exprMap"}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"$ref":"#/$defs/name"},"n":{"$ref":"#/$defs/expr"},"d":{"$ref":"#/$defs/expr"}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"$ref":"#/$defs/expr"},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"$ref":"#/$defs/name"},"as":{"$ref":"#/$defs/name"},"fields":{"$ref":"#/$defs/exprMap"}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"$ref":"#/$defs/expr"}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"$ref":"#/$defs/expr"},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"$ref":"#/$defs/name"},"in":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"offer":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/name"}},"default":{"$ref":"#/$defs/exprMap"}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"$ref":"#/$defs/name"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"subject":{"$ref":"#/$defs/expr"}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]},"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"exprMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","kit","patterns"],"properties":{"format":{"const":4},"kit":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"patterns":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"default":{}},"required":[]}},"emits":{"type":"object"}},"required":["params","emits"]}}}};

function validate116(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(data.kit === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "kit"},message:"must have required property '"+"kit"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.patterns === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "patterns"},message:"must have required property '"+"patterns"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
for(const key0 in data){
if(!(((key0 === "format") || (key0 === "kit")) || (key0 === "patterns"))){
const err3 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err4 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.kit !== undefined){
let data1 = data.kit;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err5 = {instancePath:instancePath+"/kit",schemaPath:"#/properties/kit/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
if(data1.version === undefined){
const err6 = {instancePath:instancePath+"/kit",schemaPath:"#/properties/kit/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
for(const key1 in data1){
if(!(((key1 === "id") || (key1 === "version")) || (key1 === "title"))){
const err7 = {instancePath:instancePath+"/kit",schemaPath:"#/properties/kit/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
const err8 = {instancePath:instancePath+"/kit/id",schemaPath:"#/properties/kit/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
else {
const err9 = {instancePath:instancePath+"/kit/id",schemaPath:"#/properties/kit/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
if(data1.version !== undefined){
let data3 = data1.version;
if(typeof data3 === "string"){
if(!pattern1.test(data3)){
const err10 = {instancePath:instancePath+"/kit/version",schemaPath:"#/properties/kit/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
else {
const err11 = {instancePath:instancePath+"/kit/version",schemaPath:"#/properties/kit/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err12 = {instancePath:instancePath+"/kit/title",schemaPath:"#/properties/kit/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
}
else {
const err13 = {instancePath:instancePath+"/kit",schemaPath:"#/properties/kit/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data.patterns !== undefined){
let data5 = data.patterns;
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
for(const key2 in data5){
const _errs14 = errors;
if(typeof key2 === "string"){
if(!pattern2.test(key2)){
const err14 = {instancePath:instancePath+"/patterns",schemaPath:"#/properties/patterns/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key2};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
var valid2 = _errs14 === errors;
if(!valid2){
const err15 = {instancePath:instancePath+"/patterns",schemaPath:"#/properties/patterns/propertyNames",keyword:"propertyNames",params:{propertyName: key2},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
for(const key3 in data5){
let data6 = data5[key3];
if(data6 && typeof data6 == "object" && !Array.isArray(data6)){
if(data6.params === undefined){
const err16 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/required",keyword:"required",params:{missingProperty: "params"},message:"must have required property '"+"params"+"'"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
if(data6.emits === undefined){
const err17 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/required",keyword:"required",params:{missingProperty: "emits"},message:"must have required property '"+"emits"+"'"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
for(const key4 in data6){
if(!(((key4 === "doc") || (key4 === "params")) || (key4 === "emits"))){
const err18 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key4},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
if(data6.doc !== undefined){
if(typeof data6.doc !== "string"){
const err19 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/patterns/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
if(data6.params !== undefined){
let data8 = data6.params;
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
for(const key5 in data8){
const _errs23 = errors;
if(typeof key5 === "string"){
if(!pattern2.test(key5)){
const err20 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/patterns/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key5};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
var valid5 = _errs23 === errors;
if(!valid5){
const err21 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/patterns/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key5},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
for(const key6 in data8){
let data9 = data8[key6];
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
for(const key7 in data9){
if(!((key7 === "doc") || (key7 === "default"))){
const err22 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key6.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/properties/params/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key7},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
if(data9.doc !== undefined){
if(typeof data9.doc !== "string"){
const err23 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key6.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/patterns/additionalProperties/properties/params/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
}
else {
const err24 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key6.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/properties/params/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
}
else {
const err25 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/patterns/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
if(data6.emits !== undefined){
let data11 = data6.emits;
if(!(data11 && typeof data11 == "object" && !Array.isArray(data11))){
const err26 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1")+"/emits",schemaPath:"#/properties/patterns/additionalProperties/properties/emits/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
}
else {
const err27 = {instancePath:instancePath+"/patterns/" + key3.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/patterns/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
}
else {
const err28 = {instancePath:instancePath+"/patterns",schemaPath:"#/properties/patterns/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
}
else {
const err29 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
validate116.errors = vErrors;
return errors === 0;
}

export const behaviorSet = validate117;
const schema14 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"exprMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","behaviorSet","ruleset","behaviors"],"properties":{"format":{"const":4},"behaviorSet":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"extensions":{"type":"array","items":{"type":"string"},"uniqueItems":true},"behaviors":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"scores":{"$ref":"#/$defs/exprMap"},"chooseParam":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"$ref":"#/$defs/exprMap"}},"goals":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"name":{"type":"string"},"when":{"$ref":"#/$defs/expr"},"scale":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"number"}}},"required":["name","when","scale"]}}},"required":[]}}}};

function validate118(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern2.test(key0)){
const err0 = {instancePath,schemaPath:"#/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key0};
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
validate118.errors = vErrors;
return errors === 0;
}


function validate121(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
validate121.errors = vErrors;
return errors === 0;
}


function validate117(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(data.behaviorSet === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "behaviorSet"},message:"must have required property '"+"behaviorSet"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.ruleset === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "ruleset"},message:"must have required property '"+"ruleset"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
if(data.behaviors === undefined){
const err3 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "behaviors"},message:"must have required property '"+"behaviors"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
for(const key0 in data){
if(!(((((key0 === "format") || (key0 === "behaviorSet")) || (key0 === "ruleset")) || (key0 === "extensions")) || (key0 === "behaviors"))){
const err4 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err5 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
if(data.behaviorSet !== undefined){
let data1 = data.behaviorSet;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err6 = {instancePath:instancePath+"/behaviorSet",schemaPath:"#/properties/behaviorSet/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
for(const key1 in data1){
if(!((key1 === "id") || (key1 === "title"))){
const err7 = {instancePath:instancePath+"/behaviorSet",schemaPath:"#/properties/behaviorSet/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
const err8 = {instancePath:instancePath+"/behaviorSet/id",schemaPath:"#/properties/behaviorSet/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
else {
const err9 = {instancePath:instancePath+"/behaviorSet/id",schemaPath:"#/properties/behaviorSet/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err10 = {instancePath:instancePath+"/behaviorSet/title",schemaPath:"#/properties/behaviorSet/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
}
else {
const err11 = {instancePath:instancePath+"/behaviorSet",schemaPath:"#/properties/behaviorSet/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
if(data.ruleset !== undefined){
let data4 = data.ruleset;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.id === undefined){
const err12 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
if(data4.version === undefined){
const err13 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
for(const key2 in data4){
if(!((key2 === "id") || (key2 === "version"))){
const err14 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data4.id !== undefined){
if(typeof data4.id !== "string"){
const err15 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
if(data4.version !== undefined){
let data6 = data4.version;
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
const err16 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
else {
const err17 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
}
else {
const err18 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
if(data.extensions !== undefined){
let data7 = data.extensions;
if(Array.isArray(data7)){
const len0 = data7.length;
for(let i0=0; i0<len0; i0++){
if(typeof data7[i0] !== "string"){
const err19 = {instancePath:instancePath+"/extensions/" + i0,schemaPath:"#/properties/extensions/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
let i1 = data7.length;
let j0;
if(i1 > 1){
const indices0 = {};
for(;i1--;){
let item0 = data7[i1];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j0 = indices0[item0];
const err20 = {instancePath:instancePath+"/extensions",schemaPath:"#/properties/extensions/uniqueItems",keyword:"uniqueItems",params:{i: i1, j: j0},message:"must NOT have duplicate items (items ## "+j0+" and "+i1+" are identical)"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
break;
}
indices0[item0] = i1;
}
}
}
else {
const err21 = {instancePath:instancePath+"/extensions",schemaPath:"#/properties/extensions/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
if(data.behaviors !== undefined){
let data9 = data.behaviors;
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
for(const key3 in data9){
const _errs23 = errors;
if(typeof key3 === "string"){
if(!pattern2.test(key3)){
const err22 = {instancePath:instancePath+"/behaviors",schemaPath:"#/properties/behaviors/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
var valid6 = _errs23 === errors;
if(!valid6){
const err23 = {instancePath:instancePath+"/behaviors",schemaPath:"#/properties/behaviors/propertyNames",keyword:"propertyNames",params:{propertyName: key3},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
for(const key4 in data9){
let data10 = data9[key4];
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
for(const key5 in data10){
if(!((((key5 === "doc") || (key5 === "scores")) || (key5 === "chooseParam")) || (key5 === "goals"))){
const err24 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
if(data10.doc !== undefined){
if(typeof data10.doc !== "string"){
const err25 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/behaviors/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
if(data10.scores !== undefined){
if(!(validate118(data10.scores, {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores",parentData:data10,parentDataProperty:"scores",rootData}))){
vErrors = vErrors === null ? validate118.errors : vErrors.concat(validate118.errors);
errors = vErrors.length;
}
}
if(data10.chooseParam !== undefined){
let data13 = data10.chooseParam;
if(data13 && typeof data13 == "object" && !Array.isArray(data13)){
for(const key6 in data13){
const _errs33 = errors;
if(typeof key6 === "string"){
if(!pattern2.test(key6)){
const err26 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key6};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
var valid9 = _errs33 === errors;
if(!valid9){
const err27 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/propertyNames",keyword:"propertyNames",params:{propertyName: key6},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
for(const key7 in data13){
if(!(validate118(data13[key7], {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data13,parentDataProperty:key7,rootData}))){
vErrors = vErrors === null ? validate118.errors : vErrors.concat(validate118.errors);
errors = vErrors.length;
}
}
}
else {
const err28 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
if(data10.goals !== undefined){
let data15 = data10.goals;
if(Array.isArray(data15)){
const len1 = data15.length;
for(let i2=0; i2<len1; i2++){
let data16 = data15[i2];
if(data16 && typeof data16 == "object" && !Array.isArray(data16)){
if(data16.name === undefined){
const err29 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/required",keyword:"required",params:{missingProperty: "name"},message:"must have required property '"+"name"+"'"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
if(data16.when === undefined){
const err30 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/required",keyword:"required",params:{missingProperty: "when"},message:"must have required property '"+"when"+"'"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
if(data16.scale === undefined){
const err31 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/required",keyword:"required",params:{missingProperty: "scale"},message:"must have required property '"+"scale"+"'"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
for(const key8 in data16){
if(!(((key8 === "name") || (key8 === "when")) || (key8 === "scale"))){
const err32 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key8},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
if(data16.name !== undefined){
if(typeof data16.name !== "string"){
const err33 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/name",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/name/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
if(data16.when !== undefined){
if(!(validate121(data16.when, {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/when",parentData:data16,parentDataProperty:"when",rootData}))){
vErrors = vErrors === null ? validate121.errors : vErrors.concat(validate121.errors);
errors = vErrors.length;
}
}
if(data16.scale !== undefined){
let data19 = data16.scale;
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
for(const key9 in data19){
const _errs46 = errors;
if(typeof key9 === "string"){
if(!pattern2.test(key9)){
const err34 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key9};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
var valid14 = _errs46 === errors;
if(!valid14){
const err35 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/propertyNames",keyword:"propertyNames",params:{propertyName: key9},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
for(const key10 in data19){
if(!(typeof data19[key10] == "number")){
const err36 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale/" + key10.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/additionalProperties/type",keyword:"type",params:{type: "number"},message:"must be number"};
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
const err37 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
}
else {
const err38 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
}
}
else {
const err39 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
}
else {
const err40 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err41 = {instancePath:instancePath+"/behaviors",schemaPath:"#/properties/behaviors/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
}
else {
const err42 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
validate117.errors = vErrors;
return errors === 0;
}

export const map = validate123;
const schema17 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"exprMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","map","ruleset"],"properties":{"format":{"const":4},"map":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"legend":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^.$"},"additionalProperties":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"}}},"rows":{"type":"array","minItems":1,"items":{"anyOf":[{"type":"string","minLength":1},{"type":"array","minItems":1,"items":{"type":"string","minLength":1}}]}},"cells":{"type":"array","items":{"type":"object","required":["at"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"properties":{"at":{"type":"array","items":{"type":"integer"},"minItems":2,"maxItems":3}}}},"places":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"array","items":{"type":"number"},"minItems":2,"maxItems":3},"size":{"type":"array","items":{"type":"number","exclusiveMinimum":0},"minItems":2,"maxItems":3}},"required":["at"]}},"levels":{"type":"integer","minimum":1}}};
const pattern45 = new RegExp("^.$", "u");

function validate123(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(data.map === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "map"},message:"must have required property '"+"map"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.ruleset === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "ruleset"},message:"must have required property '"+"ruleset"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
for(const key0 in data){
if(!(func2.call(schema17.properties, key0))){
const err3 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err4 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.map !== undefined){
let data1 = data.map;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err5 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
for(const key1 in data1){
if(!((key1 === "id") || (key1 === "title"))){
const err6 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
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
const err7 = {instancePath:instancePath+"/map/id",schemaPath:"#/properties/map/properties/id/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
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
const err8 = {instancePath:instancePath+"/map/id",schemaPath:"#/properties/map/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err9 = {instancePath:instancePath+"/map/title",schemaPath:"#/properties/map/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
}
else {
const err10 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
if(data.ruleset !== undefined){
let data4 = data.ruleset;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.id === undefined){
const err11 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
if(data4.version === undefined){
const err12 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
for(const key2 in data4){
if(!((key2 === "id") || (key2 === "version"))){
const err13 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data4.id !== undefined){
if(typeof data4.id !== "string"){
const err14 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data4.version !== undefined){
let data6 = data4.version;
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
const err15 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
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
const err16 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
}
else {
const err17 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
if(data.width !== undefined){
let data7 = data.width;
if(!((typeof data7 == "number") && (!(data7 % 1) && !isNaN(data7)))){
const err18 = {instancePath:instancePath+"/width",schemaPath:"#/properties/width/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
if(typeof data7 == "number"){
if(data7 < 1 || isNaN(data7)){
const err19 = {instancePath:instancePath+"/width",schemaPath:"#/properties/width/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
}
if(data.height !== undefined){
let data8 = data.height;
if(!((typeof data8 == "number") && (!(data8 % 1) && !isNaN(data8)))){
const err20 = {instancePath:instancePath+"/height",schemaPath:"#/properties/height/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
if(typeof data8 == "number"){
if(data8 < 1 || isNaN(data8)){
const err21 = {instancePath:instancePath+"/height",schemaPath:"#/properties/height/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
if(data.legend !== undefined){
let data9 = data.legend;
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
if(Object.keys(data9).length < 1){
const err22 = {instancePath:instancePath+"/legend",schemaPath:"#/properties/legend/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
for(const key3 in data9){
const _errs23 = errors;
if(typeof key3 === "string"){
if(!pattern45.test(key3)){
const err23 = {instancePath:instancePath+"/legend",schemaPath:"#/properties/legend/propertyNames/pattern",keyword:"pattern",params:{pattern: "^.$"},message:"must match pattern \""+"^.$"+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
var valid3 = _errs23 === errors;
if(!valid3){
const err24 = {instancePath:instancePath+"/legend",schemaPath:"#/properties/legend/propertyNames",keyword:"propertyNames",params:{propertyName: key3},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
for(const key4 in data9){
let data10 = data9[key4];
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
for(const key5 in data10){
const _errs27 = errors;
if(typeof key5 === "string"){
if(!pattern2.test(key5)){
const err25 = {instancePath:instancePath+"/legend/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/legend/additionalProperties/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key5};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
var valid5 = _errs27 === errors;
if(!valid5){
const err26 = {instancePath:instancePath+"/legend/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/legend/additionalProperties/propertyNames",keyword:"propertyNames",params:{propertyName: key5},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
}
else {
const err27 = {instancePath:instancePath+"/legend/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/legend/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
}
else {
const err28 = {instancePath:instancePath+"/legend",schemaPath:"#/properties/legend/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
if(data.rows !== undefined){
let data11 = data.rows;
if(Array.isArray(data11)){
if(data11.length < 1){
const err29 = {instancePath:instancePath+"/rows",schemaPath:"#/properties/rows/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
const len0 = data11.length;
for(let i0=0; i0<len0; i0++){
let data12 = data11[i0];
const _errs31 = errors;
let valid8 = false;
const _errs32 = errors;
if(typeof data12 === "string"){
if(func6(data12) < 1){
const err30 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf/0/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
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
const err31 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf/0/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
var _valid0 = _errs32 === errors;
valid8 = valid8 || _valid0;
if(!valid8){
const _errs34 = errors;
if(Array.isArray(data12)){
if(data12.length < 1){
const err32 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf/1/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
const len1 = data12.length;
for(let i1=0; i1<len1; i1++){
let data13 = data12[i1];
if(typeof data13 === "string"){
if(func6(data13) < 1){
const err33 = {instancePath:instancePath+"/rows/" + i0+"/" + i1,schemaPath:"#/properties/rows/items/anyOf/1/items/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
else {
const err34 = {instancePath:instancePath+"/rows/" + i0+"/" + i1,schemaPath:"#/properties/rows/items/anyOf/1/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
}
else {
const err35 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf/1/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
var _valid0 = _errs34 === errors;
valid8 = valid8 || _valid0;
}
if(!valid8){
const err36 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
else {
errors = _errs31;
if(vErrors !== null){
if(_errs31){
vErrors.length = _errs31;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err37 = {instancePath:instancePath+"/rows",schemaPath:"#/properties/rows/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
if(data.cells !== undefined){
let data14 = data.cells;
if(Array.isArray(data14)){
const len2 = data14.length;
for(let i2=0; i2<len2; i2++){
let data15 = data14[i2];
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
if(data15.at === undefined){
const err38 = {instancePath:instancePath+"/cells/" + i2,schemaPath:"#/properties/cells/items/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
for(const key6 in data15){
const _errs42 = errors;
if(typeof key6 === "string"){
if(!pattern2.test(key6)){
const err39 = {instancePath:instancePath+"/cells/" + i2,schemaPath:"#/properties/cells/items/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key6};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
var valid13 = _errs42 === errors;
if(!valid13){
const err40 = {instancePath:instancePath+"/cells/" + i2,schemaPath:"#/properties/cells/items/propertyNames",keyword:"propertyNames",params:{propertyName: key6},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data15.at !== undefined){
let data16 = data15.at;
if(Array.isArray(data16)){
if(data16.length > 3){
const err41 = {instancePath:instancePath+"/cells/" + i2+"/at",schemaPath:"#/properties/cells/items/properties/at/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
if(data16.length < 2){
const err42 = {instancePath:instancePath+"/cells/" + i2+"/at",schemaPath:"#/properties/cells/items/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
const len3 = data16.length;
for(let i3=0; i3<len3; i3++){
let data17 = data16[i3];
if(!((typeof data17 == "number") && (!(data17 % 1) && !isNaN(data17)))){
const err43 = {instancePath:instancePath+"/cells/" + i2+"/at/" + i3,schemaPath:"#/properties/cells/items/properties/at/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
}
else {
const err44 = {instancePath:instancePath+"/cells/" + i2+"/at",schemaPath:"#/properties/cells/items/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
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
const err45 = {instancePath:instancePath+"/cells/" + i2,schemaPath:"#/properties/cells/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
}
else {
const err46 = {instancePath:instancePath+"/cells",schemaPath:"#/properties/cells/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
if(data.places !== undefined){
let data18 = data.places;
if(data18 && typeof data18 == "object" && !Array.isArray(data18)){
for(const key7 in data18){
const _errs49 = errors;
if(typeof key7 === "string"){
if(!pattern2.test(key7)){
const err47 = {instancePath:instancePath+"/places",schemaPath:"#/properties/places/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key7};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
var valid17 = _errs49 === errors;
if(!valid17){
const err48 = {instancePath:instancePath+"/places",schemaPath:"#/properties/places/propertyNames",keyword:"propertyNames",params:{propertyName: key7},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
for(const key8 in data18){
let data19 = data18[key8];
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
if(data19.at === undefined){
const err49 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/places/additionalProperties/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
for(const key9 in data19){
if(!((key9 === "at") || (key9 === "size"))){
const err50 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/places/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
if(data19.at !== undefined){
let data20 = data19.at;
if(Array.isArray(data20)){
if(data20.length > 3){
const err51 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/places/additionalProperties/properties/at/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
if(data20.length < 2){
const err52 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/places/additionalProperties/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
const len4 = data20.length;
for(let i4=0; i4<len4; i4++){
if(!(typeof data20[i4] == "number")){
const err53 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at/" + i4,schemaPath:"#/properties/places/additionalProperties/properties/at/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
}
else {
const err54 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/places/additionalProperties/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
}
if(data19.size !== undefined){
let data22 = data19.size;
if(Array.isArray(data22)){
if(data22.length > 3){
const err55 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/places/additionalProperties/properties/size/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
if(data22.length < 2){
const err56 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/places/additionalProperties/properties/size/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
const len5 = data22.length;
for(let i5=0; i5<len5; i5++){
let data23 = data22[i5];
if(typeof data23 == "number"){
if(data23 <= 0 || isNaN(data23)){
const err57 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i5,schemaPath:"#/properties/places/additionalProperties/properties/size/items/exclusiveMinimum",keyword:"exclusiveMinimum",params:{comparison: ">", limit: 0},message:"must be > 0"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
else {
const err58 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i5,schemaPath:"#/properties/places/additionalProperties/properties/size/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
}
else {
const err59 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/places/additionalProperties/properties/size/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
}
else {
const err60 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/places/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err61 = {instancePath:instancePath+"/places",schemaPath:"#/properties/places/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
if(data.levels !== undefined){
let data24 = data.levels;
if(!((typeof data24 == "number") && (!(data24 % 1) && !isNaN(data24)))){
const err62 = {instancePath:instancePath+"/levels",schemaPath:"#/properties/levels/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
if(typeof data24 == "number"){
if(data24 < 1 || isNaN(data24)){
const err63 = {instancePath:instancePath+"/levels",schemaPath:"#/properties/levels/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
}
}
else {
const err64 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
validate123.errors = vErrors;
return errors === 0;
}

export const scenario = validate124;
const schema18 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"exprMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","scenario","ruleset","seats"],"properties":{"format":{"const":4},"scenario":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"seats":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"behavior":{"$ref":"#/$defs/name"},"referee":{"type":"boolean"}},"required":[]}},"map":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"space":{"type":"object","additionalProperties":false,"properties":{"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"levels":{"type":"integer","minimum":1},"cells":{"type":"array","items":{"type":"object","required":["at"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"properties":{"at":{"type":"array","items":{"type":"integer"},"minItems":2,"maxItems":3}}}},"places":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"array","items":{"type":"number"},"minItems":2,"maxItems":3},"size":{"type":"array","items":{"type":"number","exclusiveMinimum":0},"minItems":2,"maxItems":3}},"required":["at"]}}},"required":["width","height"]},"game":{"type":"object"},"entities":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[A-Za-z][A-Za-z0-9_-]*$"},"kind":{"$ref":"#/$defs/name"},"fields":{"type":"object"}},"required":["kind"]}},"links":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"type":"string"},"to":{"type":"string"}},"required":["rel","from","to"]}},"end":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"string","minLength":1},"when":{"$ref":"#/$defs/expr"},"outcome":{"$ref":"#/$defs/exprMap"}},"required":["when","outcome"]}},"limits":{"type":"object","additionalProperties":false,"properties":{"maxDecisions":{"type":"integer","minimum":1}},"required":[]}}};
const pattern55 = new RegExp("^[A-Za-z][A-Za-z0-9_-]*$", "u");

function validate125(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(typeof data === "string"){
if(!pattern2.test(data)){
const err0 = {instancePath,schemaPath:"#/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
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
validate125.errors = vErrors;
return errors === 0;
}


function validate129(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
validate129.errors = vErrors;
return errors === 0;
}


function validate131(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern2.test(key0)){
const err0 = {instancePath,schemaPath:"#/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key0};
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
validate131.errors = vErrors;
return errors === 0;
}


function validate124(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(data.scenario === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "scenario"},message:"must have required property '"+"scenario"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.ruleset === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "ruleset"},message:"must have required property '"+"ruleset"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
if(data.seats === undefined){
const err3 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "seats"},message:"must have required property '"+"seats"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
for(const key0 in data){
if(!(func2.call(schema18.properties, key0))){
const err4 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
const err5 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 4},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
if(data.scenario !== undefined){
let data1 = data.scenario;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
const err6 = {instancePath:instancePath+"/scenario",schemaPath:"#/properties/scenario/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
for(const key1 in data1){
if(!((key1 === "id") || (key1 === "title"))){
const err7 = {instancePath:instancePath+"/scenario",schemaPath:"#/properties/scenario/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data1.id !== undefined){
if(typeof data1.id !== "string"){
const err8 = {instancePath:instancePath+"/scenario/id",schemaPath:"#/properties/scenario/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
const err9 = {instancePath:instancePath+"/scenario/title",schemaPath:"#/properties/scenario/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
}
else {
const err10 = {instancePath:instancePath+"/scenario",schemaPath:"#/properties/scenario/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
if(data.ruleset !== undefined){
let data4 = data.ruleset;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.id === undefined){
const err11 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
if(data4.version === undefined){
const err12 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/required",keyword:"required",params:{missingProperty: "version"},message:"must have required property '"+"version"+"'"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
for(const key2 in data4){
if(!((key2 === "id") || (key2 === "version"))){
const err13 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data4.id !== undefined){
if(typeof data4.id !== "string"){
const err14 = {instancePath:instancePath+"/ruleset/id",schemaPath:"#/properties/ruleset/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data4.version !== undefined){
let data6 = data4.version;
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
const err15 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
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
const err16 = {instancePath:instancePath+"/ruleset/version",schemaPath:"#/properties/ruleset/properties/version/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
}
else {
const err17 = {instancePath:instancePath+"/ruleset",schemaPath:"#/properties/ruleset/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
if(data.seats !== undefined){
let data7 = data.seats;
if(data7 && typeof data7 == "object" && !Array.isArray(data7)){
if(Object.keys(data7).length < 1){
const err18 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
for(const key3 in data7){
const _errs19 = errors;
if(typeof key3 === "string"){
if(!pattern2.test(key3)){
const err19 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
var valid3 = _errs19 === errors;
if(!valid3){
const err20 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/propertyNames",keyword:"propertyNames",params:{propertyName: key3},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
for(const key4 in data7){
let data8 = data7[key4];
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
for(const key5 in data8){
if(!((key5 === "behavior") || (key5 === "referee"))){
const err21 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/seats/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
if(data8.behavior !== undefined){
if(!(validate125(data8.behavior, {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/behavior",parentData:data8,parentDataProperty:"behavior",rootData}))){
vErrors = vErrors === null ? validate125.errors : vErrors.concat(validate125.errors);
errors = vErrors.length;
}
}
if(data8.referee !== undefined){
if(typeof data8.referee !== "boolean"){
const err22 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/referee",schemaPath:"#/properties/seats/additionalProperties/properties/referee/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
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
const err23 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/seats/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
}
else {
const err24 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
if(data.map !== undefined){
let data11 = data.map;
if(typeof data11 === "string"){
if(!pattern0.test(data11)){
const err25 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
else {
const err26 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.space !== undefined){
let data12 = data.space;
if(data12 && typeof data12 == "object" && !Array.isArray(data12)){
if(data12.width === undefined){
const err27 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "width"},message:"must have required property '"+"width"+"'"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
if(data12.height === undefined){
const err28 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "height"},message:"must have required property '"+"height"+"'"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
for(const key6 in data12){
if(!(((((key6 === "width") || (key6 === "height")) || (key6 === "levels")) || (key6 === "cells")) || (key6 === "places"))){
const err29 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
if(data12.width !== undefined){
let data13 = data12.width;
if(!((typeof data13 == "number") && (!(data13 % 1) && !isNaN(data13)))){
const err30 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
if(typeof data13 == "number"){
if(data13 < 1 || isNaN(data13)){
const err31 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
}
if(data12.height !== undefined){
let data14 = data12.height;
if(!((typeof data14 == "number") && (!(data14 % 1) && !isNaN(data14)))){
const err32 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
if(typeof data14 == "number"){
if(data14 < 1 || isNaN(data14)){
const err33 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
if(data12.levels !== undefined){
let data15 = data12.levels;
if(!((typeof data15 == "number") && (!(data15 % 1) && !isNaN(data15)))){
const err34 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
if(typeof data15 == "number"){
if(data15 < 1 || isNaN(data15)){
const err35 = {instancePath:instancePath+"/space/levels",schemaPath:"#/properties/space/properties/levels/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
if(data12.cells !== undefined){
let data16 = data12.cells;
if(Array.isArray(data16)){
const len0 = data16.length;
for(let i0=0; i0<len0; i0++){
let data17 = data16[i0];
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
if(data17.at === undefined){
const err36 = {instancePath:instancePath+"/space/cells/" + i0,schemaPath:"#/properties/space/properties/cells/items/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
for(const key7 in data17){
const _errs42 = errors;
if(typeof key7 === "string"){
if(!pattern2.test(key7)){
const err37 = {instancePath:instancePath+"/space/cells/" + i0,schemaPath:"#/properties/space/properties/cells/items/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key7};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
var valid9 = _errs42 === errors;
if(!valid9){
const err38 = {instancePath:instancePath+"/space/cells/" + i0,schemaPath:"#/properties/space/properties/cells/items/propertyNames",keyword:"propertyNames",params:{propertyName: key7},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
}
if(data17.at !== undefined){
let data18 = data17.at;
if(Array.isArray(data18)){
if(data18.length > 3){
const err39 = {instancePath:instancePath+"/space/cells/" + i0+"/at",schemaPath:"#/properties/space/properties/cells/items/properties/at/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
if(data18.length < 2){
const err40 = {instancePath:instancePath+"/space/cells/" + i0+"/at",schemaPath:"#/properties/space/properties/cells/items/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
const len1 = data18.length;
for(let i1=0; i1<len1; i1++){
let data19 = data18[i1];
if(!((typeof data19 == "number") && (!(data19 % 1) && !isNaN(data19)))){
const err41 = {instancePath:instancePath+"/space/cells/" + i0+"/at/" + i1,schemaPath:"#/properties/space/properties/cells/items/properties/at/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
}
else {
const err42 = {instancePath:instancePath+"/space/cells/" + i0+"/at",schemaPath:"#/properties/space/properties/cells/items/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
}
else {
const err43 = {instancePath:instancePath+"/space/cells/" + i0,schemaPath:"#/properties/space/properties/cells/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
}
else {
const err44 = {instancePath:instancePath+"/space/cells",schemaPath:"#/properties/space/properties/cells/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
if(data12.places !== undefined){
let data20 = data12.places;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
for(const key8 in data20){
const _errs49 = errors;
if(typeof key8 === "string"){
if(!pattern2.test(key8)){
const err45 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key8};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
var valid13 = _errs49 === errors;
if(!valid13){
const err46 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/propertyNames",keyword:"propertyNames",params:{propertyName: key8},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
for(const key9 in data20){
let data21 = data20[key9];
if(data21 && typeof data21 == "object" && !Array.isArray(data21)){
if(data21.at === undefined){
const err47 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/places/additionalProperties/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
for(const key10 in data21){
if(!((key10 === "at") || (key10 === "size"))){
const err48 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/places/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
if(data21.at !== undefined){
let data22 = data21.at;
if(Array.isArray(data22)){
if(data22.length > 3){
const err49 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
if(data22.length < 2){
const err50 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
const len2 = data22.length;
for(let i2=0; i2<len2; i2++){
if(!(typeof data22[i2] == "number")){
const err51 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at/" + i2,schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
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
else {
const err52 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
if(data21.size !== undefined){
let data24 = data21.size;
if(Array.isArray(data24)){
if(data24.length > 3){
const err53 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/maxItems",keyword:"maxItems",params:{limit: 3},message:"must NOT have more than 3 items"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
if(data24.length < 2){
const err54 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
const len3 = data24.length;
for(let i3=0; i3<len3; i3++){
let data25 = data24[i3];
if(typeof data25 == "number"){
if(data25 <= 0 || isNaN(data25)){
const err55 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i3,schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/items/exclusiveMinimum",keyword:"exclusiveMinimum",params:{comparison: ">", limit: 0},message:"must be > 0"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
}
else {
const err56 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i3,schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
}
}
else {
const err57 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
}
else {
const err58 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/places/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
}
else {
const err59 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
}
else {
const err60 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
}
if(data.game !== undefined){
let data26 = data.game;
if(!(data26 && typeof data26 == "object" && !Array.isArray(data26))){
const err61 = {instancePath:instancePath+"/game",schemaPath:"#/properties/game/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
if(data.entities !== undefined){
let data27 = data.entities;
if(Array.isArray(data27)){
const len4 = data27.length;
for(let i4=0; i4<len4; i4++){
let data28 = data27[i4];
if(data28 && typeof data28 == "object" && !Array.isArray(data28)){
if(data28.kind === undefined){
const err62 = {instancePath:instancePath+"/entities/" + i4,schemaPath:"#/properties/entities/items/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
for(const key11 in data28){
if(!(((key11 === "id") || (key11 === "kind")) || (key11 === "fields"))){
const err63 = {instancePath:instancePath+"/entities/" + i4,schemaPath:"#/properties/entities/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
if(data28.id !== undefined){
let data29 = data28.id;
if(typeof data29 === "string"){
if(!pattern55.test(data29)){
const err64 = {instancePath:instancePath+"/entities/" + i4+"/id",schemaPath:"#/properties/entities/items/properties/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z][A-Za-z0-9_-]*$"},message:"must match pattern \""+"^[A-Za-z][A-Za-z0-9_-]*$"+"\""};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
}
else {
const err65 = {instancePath:instancePath+"/entities/" + i4+"/id",schemaPath:"#/properties/entities/items/properties/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
}
if(data28.kind !== undefined){
if(!(validate125(data28.kind, {instancePath:instancePath+"/entities/" + i4+"/kind",parentData:data28,parentDataProperty:"kind",rootData}))){
vErrors = vErrors === null ? validate125.errors : vErrors.concat(validate125.errors);
errors = vErrors.length;
}
}
if(data28.fields !== undefined){
let data31 = data28.fields;
if(!(data31 && typeof data31 == "object" && !Array.isArray(data31))){
const err66 = {instancePath:instancePath+"/entities/" + i4+"/fields",schemaPath:"#/properties/entities/items/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
}
}
else {
const err67 = {instancePath:instancePath+"/entities/" + i4,schemaPath:"#/properties/entities/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err68 = {instancePath:instancePath+"/entities",schemaPath:"#/properties/entities/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
}
if(data.links !== undefined){
let data32 = data.links;
if(Array.isArray(data32)){
const len5 = data32.length;
for(let i5=0; i5<len5; i5++){
let data33 = data32[i5];
if(data33 && typeof data33 == "object" && !Array.isArray(data33)){
if(data33.rel === undefined){
const err69 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/required",keyword:"required",params:{missingProperty: "rel"},message:"must have required property '"+"rel"+"'"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
if(data33.from === undefined){
const err70 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
if(data33.to === undefined){
const err71 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
for(const key12 in data33){
if(!(((key12 === "rel") || (key12 === "from")) || (key12 === "to"))){
const err72 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
}
if(data33.rel !== undefined){
if(!(validate125(data33.rel, {instancePath:instancePath+"/links/" + i5+"/rel",parentData:data33,parentDataProperty:"rel",rootData}))){
vErrors = vErrors === null ? validate125.errors : vErrors.concat(validate125.errors);
errors = vErrors.length;
}
}
if(data33.from !== undefined){
if(typeof data33.from !== "string"){
const err73 = {instancePath:instancePath+"/links/" + i5+"/from",schemaPath:"#/properties/links/items/properties/from/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
}
if(data33.to !== undefined){
if(typeof data33.to !== "string"){
const err74 = {instancePath:instancePath+"/links/" + i5+"/to",schemaPath:"#/properties/links/items/properties/to/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err74];
}
else {
vErrors.push(err74);
}
errors++;
}
}
}
else {
const err75 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
}
}
else {
const err76 = {instancePath:instancePath+"/links",schemaPath:"#/properties/links/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
}
if(data.end !== undefined){
let data37 = data.end;
if(Array.isArray(data37)){
const len6 = data37.length;
for(let i6=0; i6<len6; i6++){
let data38 = data37[i6];
if(data38 && typeof data38 == "object" && !Array.isArray(data38)){
if(data38.when === undefined){
const err77 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/required",keyword:"required",params:{missingProperty: "when"},message:"must have required property '"+"when"+"'"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
if(data38.outcome === undefined){
const err78 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/required",keyword:"required",params:{missingProperty: "outcome"},message:"must have required property '"+"outcome"+"'"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
for(const key13 in data38){
if(!(((key13 === "at") || (key13 === "when")) || (key13 === "outcome"))){
const err79 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key13},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
}
if(data38.at !== undefined){
let data39 = data38.at;
if(typeof data39 === "string"){
if(func6(data39) < 1){
const err80 = {instancePath:instancePath+"/end/" + i6+"/at",schemaPath:"#/properties/end/items/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
else {
const err81 = {instancePath:instancePath+"/end/" + i6+"/at",schemaPath:"#/properties/end/items/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
}
if(data38.when !== undefined){
if(!(validate129(data38.when, {instancePath:instancePath+"/end/" + i6+"/when",parentData:data38,parentDataProperty:"when",rootData}))){
vErrors = vErrors === null ? validate129.errors : vErrors.concat(validate129.errors);
errors = vErrors.length;
}
}
if(data38.outcome !== undefined){
if(!(validate131(data38.outcome, {instancePath:instancePath+"/end/" + i6+"/outcome",parentData:data38,parentDataProperty:"outcome",rootData}))){
vErrors = vErrors === null ? validate131.errors : vErrors.concat(validate131.errors);
errors = vErrors.length;
}
}
}
else {
const err82 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
}
}
else {
const err83 = {instancePath:instancePath+"/end",schemaPath:"#/properties/end/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
}
if(data.limits !== undefined){
let data42 = data.limits;
if(data42 && typeof data42 == "object" && !Array.isArray(data42)){
for(const key14 in data42){
if(!(key14 === "maxDecisions")){
const err84 = {instancePath:instancePath+"/limits",schemaPath:"#/properties/limits/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key14},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
}
if(data42.maxDecisions !== undefined){
let data43 = data42.maxDecisions;
if(!((typeof data43 == "number") && (!(data43 % 1) && !isNaN(data43)))){
const err85 = {instancePath:instancePath+"/limits/maxDecisions",schemaPath:"#/properties/limits/properties/maxDecisions/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
if(typeof data43 == "number"){
if(data43 < 1 || isNaN(data43)){
const err86 = {instancePath:instancePath+"/limits/maxDecisions",schemaPath:"#/properties/limits/properties/maxDecisions/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
}
}
else {
const err87 = {instancePath:instancePath+"/limits",schemaPath:"#/properties/limits/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err88 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
validate124.errors = vErrors;
return errors === 0;
}
