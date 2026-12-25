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

function fail(errors, instancePath, schemaPath, keyword, params, message, propertyName) {
  const error = { instancePath, schemaPath, keyword, params, message };
  if (propertyName !== undefined) error.propertyName = propertyName;
  if (errors === null) return [error];
  errors.push(error);
  return errors;
}

const namePattern0 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[a-z][A-Za-z0-9_]*$";
const namePattern1 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$";

"use strict";
export const ruleset = validate21;
const schema6 = {"$defs":{"effect":{"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"$ref":"#/$defs/exprMap"}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"$ref":"#/$defs/name"},"n":{"$ref":"#/$defs/expr"},"d":{"$ref":"#/$defs/expr"}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"$ref":"#/$defs/expr"},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"$ref":"#/$defs/name"},"as":{"$ref":"#/$defs/name"},"fields":{"$ref":"#/$defs/exprMap"}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"$ref":"#/$defs/expr"}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"$ref":"#/$defs/expr"},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"$ref":"#/$defs/name"},"in":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"offer":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}},"default":{"$ref":"#/$defs/exprMap"}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":namePattern1},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"$ref":"#/$defs/name"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"subject":{"$ref":"#/$defs/expr"}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]},"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","ruleset"],"properties":{"format":{"const":4},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"open":{"type":"array","items":{"type":"string"}},"modules":{"type":"array","items":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"uniqueItems":true},"uses":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"pattern":{"$ref":"#/$defs/name"},"with":{"type":"object"}},"required":["pattern"]}},"seats":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1,"uniqueItems":true},"enums":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"array","items":{"type":"string","pattern":"^[A-Za-z0-9_./-]+$"},"minItems":1,"uniqueItems":true}},"tables":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{}},"space":{"type":"object","additionalProperties":false,"properties":{"grid":{"enum":["square","none"]},"adjacency":{"enum":[4,8]},"corners":{"enum":["open","closed"]},"unit":{"type":"integer","minimum":1},"increment":{"type":"integer","minimum":1},"vertical":{"type":"boolean"},"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"layers":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"mutable":{"type":"boolean"},"doc":{"type":"string"},"public":{"type":"boolean"}},"required":["type","default"]}},"blocksMove":{"$ref":"#/$defs/expr"},"blocksSight":{"$ref":"#/$defs/expr"},"size":{"type":"object","additionalProperties":false,"properties":{"min":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":3},"max":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":3}},"required":[]},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"$ref":"#/$defs/expr"},"message":{"type":"string"}},"required":["that","message"]}},"places":{"type":"array","items":{"$ref":"#/$defs/name"},"uniqueItems":true},"map":{"type":"object","additionalProperties":false,"properties":{"standard":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"only":{"type":"boolean"}},"required":["standard"]},"levels":{"type":"integer","minimum":1},"paths":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"$ref":"#/$defs/typeMap"},"step":{"$ref":"#/$defs/expr"},"cost":{"$ref":"#/$defs/expr"},"passable":{"$ref":"#/$defs/expr"},"nextState":{"$ref":"#/$defs/expr"},"state":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"init":{}},"required":["type","init"]},"doc":{"type":"string"}},"required":["cost"]}}},"required":["grid"]},"globals":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","object"],"additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"doc":{"type":"string"},"public":{"type":"boolean"}},"required":["type"]}},"kinds":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"agent":{"type":"object","additionalProperties":false,"properties":{"seat":{"$ref":"#/$defs/name"}},"required":["seat"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"fields":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","object"],"additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"type":["string","number","boolean","object"],"propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"doc":{"type":"string"},"public":{"type":"boolean"},"carry":{"type":"boolean"}},"required":["type"]}},"derived":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"value":{"$ref":"#/$defs/expr"},"each":{"$ref":"#/$defs/name"},"doc":{"type":"string"},"combine":{"enum":["sum","max","min","any","all"]},"sources":{"$ref":"#/$defs/exprMap"}},"required":[]}},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"$ref":"#/$defs/expr"},"message":{"type":"string"}},"required":["that","message"]}},"public":{"type":"boolean"},"content":{"enum":["template","shared"]}},"required":[]}},"relations":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"from":{"$ref":"#/$defs/name"},"to":{"$ref":"#/$defs/name"},"inverse":{"$ref":"#/$defs/name"},"doc":{"type":"string"}},"required":["from","to"]}},"signals":{"type":"object","propertyNames":{"pattern":namePattern1},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"$ref":"#/$defs/typeMap"},"doc":{"type":"string"},"returns":{"$ref":"#/$defs/typeMap"}},"required":[]}},"reactions":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"on":{"type":"string","pattern":namePattern1},"when":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["on","do"]}},"procedures":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"$ref":"#/$defs/typeMap"},"returns":{"$ref":"#/$defs/typeMap"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["do"]}},"intents":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"anyOf":[{"type":"string"},{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"in":{"$ref":"#/$defs/expr"},"range":{"type":"object","additionalProperties":false,"properties":{"min":{"$ref":"#/$defs/expr"},"max":{"$ref":"#/$defs/expr"},"step":{"$ref":"#/$defs/expr"}},"required":["min","max"]},"contact":{"$ref":"#/$defs/name"}},"required":["type"]}]}},"gate":{"anyOf":[{"$ref":"#/$defs/expr"},{"type":"array","items":{"$ref":"#/$defs/expr"}}]},"effects":{"type":"array","items":{"$ref":"#/$defs/effect"}},"actor":{"$ref":"#/$defs/name"},"returns":{"$ref":"#/$defs/typeMap"}},"required":["effects","actor"]}},"menus":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"array","items":{"$ref":"#/$defs/name"},"uniqueItems":true}},"flow":{"type":"array","items":{"$ref":"#/$defs/effect"}},"reports":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"fields":{"$ref":"#/$defs/typeMap"},"subject":{"$ref":"#/$defs/name"},"recall":{"const":false}},"required":["fields"]}}}};
const func2 = Object.prototype.hasOwnProperty;
const func0 = equal;
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern3 = new RegExp(namePattern0, "u");
const pattern5 = new RegExp("^[A-Za-z0-9_./-]+$", "u");
const pattern20 = new RegExp(namePattern1, "u");
const schema7 = {"type":"string","pattern":namePattern0};

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(typeof data === "string"){
if(!pattern3.test(data)){
vErrors = fail(vErrors, instancePath, "#/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "string"}, "must be string");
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
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: schema8.type}, "must be string,number,boolean");
errors++;
}
validate25.errors = vErrors;
return errors === 0;
}

const schema9 = {"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}};

function validate30(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern3.test(key0)){
vErrors = fail(vErrors, instancePath, "#/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key0);
errors++;
}
}
var valid0 = _errs1 === errors;
if(!valid0){
vErrors = fail(vErrors, instancePath, "#/propertyNames", "propertyNames", {propertyName: key0}, "property name must be valid");
errors++;
}
}
for(const key1 in data){
if(typeof data[key1] !== "string"){
vErrors = fail(vErrors, instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"), "#/additionalProperties/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate30.errors = vErrors;
return errors === 0;
}

const schema10 = {"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}};

function validate39(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern3.test(key0)){
vErrors = fail(vErrors, instancePath, "#/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key0);
errors++;
}
}
var valid0 = _errs1 === errors;
if(!valid0){
vErrors = fail(vErrors, instancePath, "#/propertyNames", "propertyNames", {propertyName: key0}, "property name must be valid");
errors++;
}
}
for(const key1 in data){
let data0 = data[key1];
if(((typeof data0 !== "string") && (!(typeof data0 == "number"))) && (typeof data0 !== "boolean")){
vErrors = fail(vErrors, instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"), "#/additionalProperties/type", "type", {type: schema10.additionalProperties.type}, "must be string,number,boolean");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate39.errors = vErrors;
return errors === 0;
}

const schema11 = {"type":"object","additionalProperties":false,"properties":{"let":{},"roll":{},"set":{},"at":{},"create":{},"destroy":{},"link":{},"unlink":{},"if":{},"then":{},"else":{},"each":{},"in":{},"do":{},"while":{},"prompt":{},"done":{},"emit":{},"with":{},"as":{},"call":{},"observe":{},"withdraw":{},"forget":{},"replaceMemory":{},"fabricate":{},"restoreMemory":{},"validate":{},"evaluateEnd":{}},"required":[],"anyOf":[{"required":["let"]},{"required":["roll"]},{"required":["set"]},{"required":["at"]},{"required":["create"]},{"required":["destroy"]},{"required":["link"]},{"required":["unlink"]},{"required":["if"]},{"required":["each"]},{"required":["while"]},{"required":["prompt"]},{"required":["done"]},{"required":["emit"]},{"required":["call"]},{"required":["observe"]},{"required":["withdraw"]},{"required":["forget"]},{"required":["replaceMemory"]},{"required":["fabricate"]},{"required":["restoreMemory"]},{"required":["validate"]},{"required":["evaluateEnd"]}],"allOf":[{"if":{"required":["let"]},"then":{"type":"object","additionalProperties":false,"properties":{"let":{"$ref":"#/$defs/exprMap"}},"required":["let"]}},{"if":{"required":["roll"]},"then":{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"$ref":"#/$defs/name"},"n":{"$ref":"#/$defs/expr"},"d":{"$ref":"#/$defs/expr"}},"required":["as","d"]}},"required":["roll"]}},{"if":{"required":["set"],"not":{"required":["at"]}},"then":{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["set"]}},{"if":{"required":["at"]},"then":{"type":"object","additionalProperties":false,"properties":{"at":{"$ref":"#/$defs/expr"},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/expr"}}},"required":["at","set"]}},{"if":{"required":["create"]},"then":{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"$ref":"#/$defs/name"},"as":{"$ref":"#/$defs/name"},"fields":{"$ref":"#/$defs/exprMap"}},"required":["kind"]}},"required":["create"]}},{"if":{"required":["destroy"]},"then":{"type":"object","additionalProperties":false,"properties":{"destroy":{"$ref":"#/$defs/expr"}},"required":["destroy"]}},{"if":{"required":["link"]},"then":{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["link"]}},{"if":{"required":["unlink"]},"then":{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"$ref":"#/$defs/expr"},"to":{"$ref":"#/$defs/expr"}},"required":["rel","from","to"]}},"required":["unlink"]}},{"if":{"required":["if"]},"then":{"type":"object","additionalProperties":false,"properties":{"if":{"$ref":"#/$defs/expr"},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]}},{"if":{"required":["each"]},"then":{"type":"object","additionalProperties":false,"properties":{"each":{"$ref":"#/$defs/name"},"in":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]}},{"if":{"required":["while"]},"then":{"type":"object","additionalProperties":false,"properties":{"while":{"$ref":"#/$defs/expr"},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]}},{"if":{"required":["prompt"]},"then":{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"offer":{"type":"array","items":{"$ref":"#/$defs/name"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}},"default":{"$ref":"#/$defs/exprMap"}},"required":["agent","offer"]}},"required":["prompt"]}},{"if":{"required":["done"]},"then":{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]}},{"if":{"required":["emit"]},"then":{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":namePattern1},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["emit"]}},{"if":{"required":["call"]},"then":{"type":"object","additionalProperties":false,"properties":{"call":{"$ref":"#/$defs/name"},"with":{"$ref":"#/$defs/exprMap"},"as":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/name"}}},"required":["call"]}},{"if":{"required":["observe"]},"then":{"type":"object","additionalProperties":false,"properties":{"observe":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"},"subject":{"$ref":"#/$defs/expr"}},"required":["to","report","key","with"]}},"required":["observe"]}},{"if":{"required":["withdraw"]},"then":{"type":"object","additionalProperties":false,"properties":{"withdraw":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["withdraw"]}},{"if":{"required":["forget"]},"then":{"type":"object","additionalProperties":false,"properties":{"forget":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report"]}},"required":["forget"]}},{"if":{"required":["replaceMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"replaceMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["replaceMemory"]}},{"if":{"required":["fabricate"]},"then":{"type":"object","additionalProperties":false,"properties":{"fabricate":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"},"with":{"$ref":"#/$defs/exprMap"}},"required":["to","report","key","with"]}},"required":["fabricate"]}},{"if":{"required":["restoreMemory"]},"then":{"type":"object","additionalProperties":false,"properties":{"restoreMemory":{"type":"object","additionalProperties":false,"properties":{"to":{"$ref":"#/$defs/expr"},"report":{"$ref":"#/$defs/name"},"key":{"$ref":"#/$defs/expr"}},"required":["to","report","key"]}},"required":["restoreMemory"]}},{"if":{"required":["validate"]},"then":{"type":"object","additionalProperties":false,"properties":{"validate":{"const":true}},"required":["validate"]}},{"if":{"required":["evaluateEnd"]},"then":{"type":"object","additionalProperties":false,"properties":{"evaluateEnd":{"type":"string","minLength":1}},"required":["evaluateEnd"]}}]};
const wrapper0 = {validate: validate48};
const func6 = ucs2length;

function validate48(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
const _errs1 = errors;
let valid0 = false;
const _errs2 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.let === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/0/required", "required", {missingProperty: "let"}, "must have required property '"+"let"+"'");
errors++;
}
}
var _valid0 = _errs2 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs3 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.roll === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/1/required", "required", {missingProperty: "roll"}, "must have required property '"+"roll"+"'");
errors++;
}
}
var _valid0 = _errs3 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs4 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.set === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/2/required", "required", {missingProperty: "set"}, "must have required property '"+"set"+"'");
errors++;
}
}
var _valid0 = _errs4 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs5 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.at === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/3/required", "required", {missingProperty: "at"}, "must have required property '"+"at"+"'");
errors++;
}
}
var _valid0 = _errs5 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs6 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.create === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/4/required", "required", {missingProperty: "create"}, "must have required property '"+"create"+"'");
errors++;
}
}
var _valid0 = _errs6 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs7 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.destroy === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/5/required", "required", {missingProperty: "destroy"}, "must have required property '"+"destroy"+"'");
errors++;
}
}
var _valid0 = _errs7 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs8 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.link === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/6/required", "required", {missingProperty: "link"}, "must have required property '"+"link"+"'");
errors++;
}
}
var _valid0 = _errs8 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs9 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.unlink === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/7/required", "required", {missingProperty: "unlink"}, "must have required property '"+"unlink"+"'");
errors++;
}
}
var _valid0 = _errs9 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs10 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.if === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/8/required", "required", {missingProperty: "if"}, "must have required property '"+"if"+"'");
errors++;
}
}
var _valid0 = _errs10 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs11 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.each === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/9/required", "required", {missingProperty: "each"}, "must have required property '"+"each"+"'");
errors++;
}
}
var _valid0 = _errs11 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs12 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.while === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/10/required", "required", {missingProperty: "while"}, "must have required property '"+"while"+"'");
errors++;
}
}
var _valid0 = _errs12 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs13 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.prompt === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/11/required", "required", {missingProperty: "prompt"}, "must have required property '"+"prompt"+"'");
errors++;
}
}
var _valid0 = _errs13 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs14 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.done === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/12/required", "required", {missingProperty: "done"}, "must have required property '"+"done"+"'");
errors++;
}
}
var _valid0 = _errs14 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs15 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.emit === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/13/required", "required", {missingProperty: "emit"}, "must have required property '"+"emit"+"'");
errors++;
}
}
var _valid0 = _errs15 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs16 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.call === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/14/required", "required", {missingProperty: "call"}, "must have required property '"+"call"+"'");
errors++;
}
}
var _valid0 = _errs16 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs17 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.observe === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/15/required", "required", {missingProperty: "observe"}, "must have required property '"+"observe"+"'");
errors++;
}
}
var _valid0 = _errs17 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs18 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.withdraw === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/16/required", "required", {missingProperty: "withdraw"}, "must have required property '"+"withdraw"+"'");
errors++;
}
}
var _valid0 = _errs18 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs19 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.forget === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/17/required", "required", {missingProperty: "forget"}, "must have required property '"+"forget"+"'");
errors++;
}
}
var _valid0 = _errs19 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs20 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.replaceMemory === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/18/required", "required", {missingProperty: "replaceMemory"}, "must have required property '"+"replaceMemory"+"'");
errors++;
}
}
var _valid0 = _errs20 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs21 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.fabricate === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/19/required", "required", {missingProperty: "fabricate"}, "must have required property '"+"fabricate"+"'");
errors++;
}
}
var _valid0 = _errs21 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs22 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.restoreMemory === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/20/required", "required", {missingProperty: "restoreMemory"}, "must have required property '"+"restoreMemory"+"'");
errors++;
}
}
var _valid0 = _errs22 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs23 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.validate === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/21/required", "required", {missingProperty: "validate"}, "must have required property '"+"validate"+"'");
errors++;
}
}
var _valid0 = _errs23 === errors;
valid0 = valid0 || _valid0;
if(!valid0){
const _errs24 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.evaluateEnd === undefined){
vErrors = fail(vErrors, instancePath, "#/anyOf/22/required", "required", {missingProperty: "evaluateEnd"}, "must have required property '"+"evaluateEnd"+"'");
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
vErrors = fail(vErrors, instancePath, "#/anyOf", "anyOf", {}, "must match a schema in anyOf");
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
vErrors = fail(vErrors, instancePath, "#/allOf/0/then/required", "required", {missingProperty: "let"}, "must have required property '"+"let"+"'");
errors++;
}
for(const key0 in data){
if(!(key0 === "let")){
vErrors = fail(vErrors, instancePath, "#/allOf/0/then/additionalProperties", "additionalProperties", {additionalProperty: key0}, "must NOT have additional properties");
errors++;
}
}
if(data.let !== undefined){
if(!(validate39(data.let, {instancePath:instancePath+"/let",parentData:data,parentDataProperty:"let",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/0/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid1 = _errs28 === errors;
valid2 = _valid1;
}
if(!valid2){
vErrors = fail(vErrors, instancePath, "#/allOf/0/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/1/then/required", "required", {missingProperty: "roll"}, "must have required property '"+"roll"+"'");
errors++;
}
for(const key1 in data){
if(!(key1 === "roll")){
vErrors = fail(vErrors, instancePath, "#/allOf/1/then/additionalProperties", "additionalProperties", {additionalProperty: key1}, "must NOT have additional properties");
errors++;
}
}
if(data.roll !== undefined){
let data1 = data.roll;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.as === undefined){
vErrors = fail(vErrors, instancePath+"/roll", "#/allOf/1/then/properties/roll/required", "required", {missingProperty: "as"}, "must have required property '"+"as"+"'");
errors++;
}
if(data1.d === undefined){
vErrors = fail(vErrors, instancePath+"/roll", "#/allOf/1/then/properties/roll/required", "required", {missingProperty: "d"}, "must have required property '"+"d"+"'");
errors++;
}
for(const key2 in data1){
if(!(((key2 === "as") || (key2 === "n")) || (key2 === "d"))){
vErrors = fail(vErrors, instancePath+"/roll", "#/allOf/1/then/properties/roll/additionalProperties", "additionalProperties", {additionalProperty: key2}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/roll", "#/allOf/1/then/properties/roll/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/1/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid2 = _errs35 === errors;
valid4 = _valid2;
}
if(!valid4){
vErrors = fail(vErrors, instancePath, "#/allOf/1/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/2/then/required", "required", {missingProperty: "set"}, "must have required property '"+"set"+"'");
errors++;
}
for(const key3 in data){
if(!(key3 === "set")){
vErrors = fail(vErrors, instancePath, "#/allOf/2/then/additionalProperties", "additionalProperties", {additionalProperty: key3}, "must NOT have additional properties");
errors++;
}
}
if(data.set !== undefined){
let data5 = data.set;
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
if(Object.keys(data5).length < 1){
vErrors = fail(vErrors, instancePath+"/set", "#/allOf/2/then/properties/set/minProperties", "minProperties", {limit: 1}, "must NOT have fewer than 1 properties");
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
vErrors = fail(vErrors, instancePath+"/set", "#/allOf/2/then/properties/set/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/2/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid3 = _errs49 === errors;
valid7 = _valid3;
}
if(!valid7){
vErrors = fail(vErrors, instancePath, "#/allOf/2/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/3/then/required", "required", {missingProperty: "at"}, "must have required property '"+"at"+"'");
errors++;
}
if(data.set === undefined){
vErrors = fail(vErrors, instancePath, "#/allOf/3/then/required", "required", {missingProperty: "set"}, "must have required property '"+"set"+"'");
errors++;
}
for(const key5 in data){
if(!((key5 === "at") || (key5 === "set"))){
vErrors = fail(vErrors, instancePath, "#/allOf/3/then/additionalProperties", "additionalProperties", {additionalProperty: key5}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/set", "#/allOf/3/then/properties/set/minProperties", "minProperties", {limit: 1}, "must NOT have fewer than 1 properties");
errors++;
}
for(const key6 in data8){
const _errs65 = errors;
if(typeof key6 === "string"){
if(!pattern3.test(key6)){
vErrors = fail(vErrors, instancePath+"/set", "#/allOf/3/then/properties/set/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key6);
errors++;
}
}
var valid13 = _errs65 === errors;
if(!valid13){
vErrors = fail(vErrors, instancePath+"/set", "#/allOf/3/then/properties/set/propertyNames", "propertyNames", {propertyName: key6}, "property name must be valid");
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
vErrors = fail(vErrors, instancePath+"/set", "#/allOf/3/then/properties/set/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/3/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid4 = _errs59 === errors;
valid11 = _valid4;
}
if(!valid11){
vErrors = fail(vErrors, instancePath, "#/allOf/3/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/4/then/required", "required", {missingProperty: "create"}, "must have required property '"+"create"+"'");
errors++;
}
for(const key8 in data){
if(!(key8 === "create")){
vErrors = fail(vErrors, instancePath, "#/allOf/4/then/additionalProperties", "additionalProperties", {additionalProperty: key8}, "must NOT have additional properties");
errors++;
}
}
if(data.create !== undefined){
let data10 = data.create;
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
if(data10.kind === undefined){
vErrors = fail(vErrors, instancePath+"/create", "#/allOf/4/then/properties/create/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
for(const key9 in data10){
if(!(((key9 === "kind") || (key9 === "as")) || (key9 === "fields"))){
vErrors = fail(vErrors, instancePath+"/create", "#/allOf/4/then/properties/create/additionalProperties", "additionalProperties", {additionalProperty: key9}, "must NOT have additional properties");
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
if(!(validate39(data10.fields, {instancePath:instancePath+"/create/fields",parentData:data10,parentDataProperty:"fields",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/create", "#/allOf/4/then/properties/create/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/4/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid5 = _errs71 === errors;
valid15 = _valid5;
}
if(!valid15){
vErrors = fail(vErrors, instancePath, "#/allOf/4/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/5/then/required", "required", {missingProperty: "destroy"}, "must have required property '"+"destroy"+"'");
errors++;
}
for(const key10 in data){
if(!(key10 === "destroy")){
vErrors = fail(vErrors, instancePath, "#/allOf/5/then/additionalProperties", "additionalProperties", {additionalProperty: key10}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath, "#/allOf/5/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid6 = _errs83 === errors;
valid18 = _valid6;
}
if(!valid18){
vErrors = fail(vErrors, instancePath, "#/allOf/5/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/6/then/required", "required", {missingProperty: "link"}, "must have required property '"+"link"+"'");
errors++;
}
for(const key11 in data){
if(!(key11 === "link")){
vErrors = fail(vErrors, instancePath, "#/allOf/6/then/additionalProperties", "additionalProperties", {additionalProperty: key11}, "must NOT have additional properties");
errors++;
}
}
if(data.link !== undefined){
let data15 = data.link;
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
if(data15.rel === undefined){
vErrors = fail(vErrors, instancePath+"/link", "#/allOf/6/then/properties/link/required", "required", {missingProperty: "rel"}, "must have required property '"+"rel"+"'");
errors++;
}
if(data15.from === undefined){
vErrors = fail(vErrors, instancePath+"/link", "#/allOf/6/then/properties/link/required", "required", {missingProperty: "from"}, "must have required property '"+"from"+"'");
errors++;
}
if(data15.to === undefined){
vErrors = fail(vErrors, instancePath+"/link", "#/allOf/6/then/properties/link/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
for(const key12 in data15){
if(!(((key12 === "rel") || (key12 === "from")) || (key12 === "to"))){
vErrors = fail(vErrors, instancePath+"/link", "#/allOf/6/then/properties/link/additionalProperties", "additionalProperties", {additionalProperty: key12}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/link", "#/allOf/6/then/properties/link/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/6/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid7 = _errs90 === errors;
valid20 = _valid7;
}
if(!valid20){
vErrors = fail(vErrors, instancePath, "#/allOf/6/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/7/then/required", "required", {missingProperty: "unlink"}, "must have required property '"+"unlink"+"'");
errors++;
}
for(const key13 in data){
if(!(key13 === "unlink")){
vErrors = fail(vErrors, instancePath, "#/allOf/7/then/additionalProperties", "additionalProperties", {additionalProperty: key13}, "must NOT have additional properties");
errors++;
}
}
if(data.unlink !== undefined){
let data19 = data.unlink;
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
if(data19.rel === undefined){
vErrors = fail(vErrors, instancePath+"/unlink", "#/allOf/7/then/properties/unlink/required", "required", {missingProperty: "rel"}, "must have required property '"+"rel"+"'");
errors++;
}
if(data19.from === undefined){
vErrors = fail(vErrors, instancePath+"/unlink", "#/allOf/7/then/properties/unlink/required", "required", {missingProperty: "from"}, "must have required property '"+"from"+"'");
errors++;
}
if(data19.to === undefined){
vErrors = fail(vErrors, instancePath+"/unlink", "#/allOf/7/then/properties/unlink/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
for(const key14 in data19){
if(!(((key14 === "rel") || (key14 === "from")) || (key14 === "to"))){
vErrors = fail(vErrors, instancePath+"/unlink", "#/allOf/7/then/properties/unlink/additionalProperties", "additionalProperties", {additionalProperty: key14}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/unlink", "#/allOf/7/then/properties/unlink/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/7/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid8 = _errs102 === errors;
valid23 = _valid8;
}
if(!valid23){
vErrors = fail(vErrors, instancePath, "#/allOf/7/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/8/then/required", "required", {missingProperty: "if"}, "must have required property '"+"if"+"'");
errors++;
}
if(data.then === undefined){
vErrors = fail(vErrors, instancePath, "#/allOf/8/then/required", "required", {missingProperty: "then"}, "must have required property '"+"then"+"'");
errors++;
}
for(const key15 in data){
if(!(((key15 === "if") || (key15 === "then")) || (key15 === "else"))){
vErrors = fail(vErrors, instancePath, "#/allOf/8/then/additionalProperties", "additionalProperties", {additionalProperty: key15}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/then", "#/allOf/8/then/properties/then/type", "type", {type: "array"}, "must be array");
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
vErrors = fail(vErrors, instancePath+"/else", "#/allOf/8/then/properties/else/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/8/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid9 = _errs114 === errors;
valid26 = _valid9;
}
if(!valid26){
vErrors = fail(vErrors, instancePath, "#/allOf/8/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/9/then/required", "required", {missingProperty: "each"}, "must have required property '"+"each"+"'");
errors++;
}
if(data.in === undefined){
vErrors = fail(vErrors, instancePath, "#/allOf/9/then/required", "required", {missingProperty: "in"}, "must have required property '"+"in"+"'");
errors++;
}
if(data.do === undefined){
vErrors = fail(vErrors, instancePath, "#/allOf/9/then/required", "required", {missingProperty: "do"}, "must have required property '"+"do"+"'");
errors++;
}
for(const key16 in data){
if(!(((key16 === "each") || (key16 === "in")) || (key16 === "do"))){
vErrors = fail(vErrors, instancePath, "#/allOf/9/then/additionalProperties", "additionalProperties", {additionalProperty: key16}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/do", "#/allOf/9/then/properties/do/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/9/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid10 = _errs127 === errors;
valid32 = _valid10;
}
if(!valid32){
vErrors = fail(vErrors, instancePath, "#/allOf/9/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/10/then/required", "required", {missingProperty: "while"}, "must have required property '"+"while"+"'");
errors++;
}
if(data.do === undefined){
vErrors = fail(vErrors, instancePath, "#/allOf/10/then/required", "required", {missingProperty: "do"}, "must have required property '"+"do"+"'");
errors++;
}
for(const key17 in data){
if(!((key17 === "while") || (key17 === "do"))){
vErrors = fail(vErrors, instancePath, "#/allOf/10/then/additionalProperties", "additionalProperties", {additionalProperty: key17}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/do", "#/allOf/10/then/properties/do/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/10/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid11 = _errs138 === errors;
valid36 = _valid11;
}
if(!valid36){
vErrors = fail(vErrors, instancePath, "#/allOf/10/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/11/then/required", "required", {missingProperty: "prompt"}, "must have required property '"+"prompt"+"'");
errors++;
}
for(const key18 in data){
if(!(key18 === "prompt")){
vErrors = fail(vErrors, instancePath, "#/allOf/11/then/additionalProperties", "additionalProperties", {additionalProperty: key18}, "must NOT have additional properties");
errors++;
}
}
if(data.prompt !== undefined){
let data35 = data.prompt;
if(data35 && typeof data35 == "object" && !Array.isArray(data35)){
if(data35.agent === undefined){
vErrors = fail(vErrors, instancePath+"/prompt", "#/allOf/11/then/properties/prompt/required", "required", {missingProperty: "agent"}, "must have required property '"+"agent"+"'");
errors++;
}
if(data35.offer === undefined){
vErrors = fail(vErrors, instancePath+"/prompt", "#/allOf/11/then/properties/prompt/required", "required", {missingProperty: "offer"}, "must have required property '"+"offer"+"'");
errors++;
}
for(const key19 in data35){
if(!(((((((key19 === "agent") || (key19 === "with")) || (key19 === "offer")) || (key19 === "repeat")) || (key19 === "ifNone")) || (key19 === "as")) || (key19 === "default"))){
vErrors = fail(vErrors, instancePath+"/prompt", "#/allOf/11/then/properties/prompt/additionalProperties", "additionalProperties", {additionalProperty: key19}, "must NOT have additional properties");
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
if(!(validate39(data35.with, {instancePath:instancePath+"/prompt/with",parentData:data35,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
errors = vErrors.length;
}
}
if(data35.offer !== undefined){
let data38 = data35.offer;
if(Array.isArray(data38)){
if(data38.length < 1){
vErrors = fail(vErrors, instancePath+"/prompt/offer", "#/allOf/11/then/properties/prompt/properties/offer/minItems", "minItems", {limit: 1}, "must NOT have fewer than 1 items");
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
vErrors = fail(vErrors, instancePath+"/prompt/offer", "#/allOf/11/then/properties/prompt/properties/offer/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data35.repeat !== undefined){
if(typeof data35.repeat !== "boolean"){
vErrors = fail(vErrors, instancePath+"/prompt/repeat", "#/allOf/11/then/properties/prompt/properties/repeat/type", "type", {type: "boolean"}, "must be boolean");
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
vErrors = fail(vErrors, instancePath+"/prompt/ifNone", "#/allOf/11/then/properties/prompt/properties/ifNone/type", "type", {type: "array"}, "must be array");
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
vErrors = fail(vErrors, instancePath+"/prompt/as", "#/allOf/11/then/properties/prompt/properties/as/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key20);
errors++;
}
}
var valid47 = _errs166 === errors;
if(!valid47){
vErrors = fail(vErrors, instancePath+"/prompt/as", "#/allOf/11/then/properties/prompt/properties/as/propertyNames", "propertyNames", {propertyName: key20}, "property name must be valid");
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
vErrors = fail(vErrors, instancePath+"/prompt/as", "#/allOf/11/then/properties/prompt/properties/as/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data35.default !== undefined){
if(!(validate39(data35.default, {instancePath:instancePath+"/prompt/default",parentData:data35,parentDataProperty:"default",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/prompt", "#/allOf/11/then/properties/prompt/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/11/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid12 = _errs148 === errors;
valid40 = _valid12;
}
if(!valid40){
vErrors = fail(vErrors, instancePath, "#/allOf/11/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/12/then/required", "required", {missingProperty: "done"}, "must have required property '"+"done"+"'");
errors++;
}
for(const key22 in data){
if(!(key22 === "done")){
vErrors = fail(vErrors, instancePath, "#/allOf/12/then/additionalProperties", "additionalProperties", {additionalProperty: key22}, "must NOT have additional properties");
errors++;
}
}
if(data.done !== undefined){
if(true !== data.done){
vErrors = fail(vErrors, instancePath+"/done", "#/allOf/12/then/properties/done/const", "const", {allowedValue: true}, "must be equal to constant");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/12/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid13 = _errs173 === errors;
valid49 = _valid13;
}
if(!valid49){
vErrors = fail(vErrors, instancePath, "#/allOf/12/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/13/then/required", "required", {missingProperty: "emit"}, "must have required property '"+"emit"+"'");
errors++;
}
for(const key23 in data){
if(!(((key23 === "emit") || (key23 === "with")) || (key23 === "as"))){
vErrors = fail(vErrors, instancePath, "#/allOf/13/then/additionalProperties", "additionalProperties", {additionalProperty: key23}, "must NOT have additional properties");
errors++;
}
}
if(data.emit !== undefined){
let data47 = data.emit;
if(typeof data47 === "string"){
if(!pattern20.test(data47)){
vErrors = fail(vErrors, instancePath+"/emit", "#/allOf/13/then/properties/emit/pattern", "pattern", {pattern: namePattern1}, "must match pattern \""+namePattern1+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/emit", "#/allOf/13/then/properties/emit/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data.with !== undefined){
if(!(validate39(data.with, {instancePath:instancePath+"/with",parentData:data,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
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
vErrors = fail(vErrors, instancePath+"/as", "#/allOf/13/then/properties/as/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key24);
errors++;
}
}
var valid53 = _errs188 === errors;
if(!valid53){
vErrors = fail(vErrors, instancePath+"/as", "#/allOf/13/then/properties/as/propertyNames", "propertyNames", {propertyName: key24}, "property name must be valid");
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
vErrors = fail(vErrors, instancePath+"/as", "#/allOf/13/then/properties/as/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/13/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid14 = _errs180 === errors;
valid51 = _valid14;
}
if(!valid51){
vErrors = fail(vErrors, instancePath, "#/allOf/13/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/14/then/required", "required", {missingProperty: "call"}, "must have required property '"+"call"+"'");
errors++;
}
for(const key26 in data){
if(!(((key26 === "call") || (key26 === "with")) || (key26 === "as"))){
vErrors = fail(vErrors, instancePath, "#/allOf/14/then/additionalProperties", "additionalProperties", {additionalProperty: key26}, "must NOT have additional properties");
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
if(!(validate39(data.with, {instancePath:instancePath+"/with",parentData:data,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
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
vErrors = fail(vErrors, instancePath+"/as", "#/allOf/14/then/properties/as/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key27);
errors++;
}
}
var valid57 = _errs201 === errors;
if(!valid57){
vErrors = fail(vErrors, instancePath+"/as", "#/allOf/14/then/properties/as/propertyNames", "propertyNames", {propertyName: key27}, "property name must be valid");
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
vErrors = fail(vErrors, instancePath+"/as", "#/allOf/14/then/properties/as/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/14/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid15 = _errs194 === errors;
valid55 = _valid15;
}
if(!valid55){
vErrors = fail(vErrors, instancePath, "#/allOf/14/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/15/then/required", "required", {missingProperty: "observe"}, "must have required property '"+"observe"+"'");
errors++;
}
for(const key29 in data){
if(!(key29 === "observe")){
vErrors = fail(vErrors, instancePath, "#/allOf/15/then/additionalProperties", "additionalProperties", {additionalProperty: key29}, "must NOT have additional properties");
errors++;
}
}
if(data.observe !== undefined){
let data55 = data.observe;
if(data55 && typeof data55 == "object" && !Array.isArray(data55)){
if(data55.to === undefined){
vErrors = fail(vErrors, instancePath+"/observe", "#/allOf/15/then/properties/observe/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
if(data55.report === undefined){
vErrors = fail(vErrors, instancePath+"/observe", "#/allOf/15/then/properties/observe/required", "required", {missingProperty: "report"}, "must have required property '"+"report"+"'");
errors++;
}
if(data55.key === undefined){
vErrors = fail(vErrors, instancePath+"/observe", "#/allOf/15/then/properties/observe/required", "required", {missingProperty: "key"}, "must have required property '"+"key"+"'");
errors++;
}
if(data55.with === undefined){
vErrors = fail(vErrors, instancePath+"/observe", "#/allOf/15/then/properties/observe/required", "required", {missingProperty: "with"}, "must have required property '"+"with"+"'");
errors++;
}
for(const key30 in data55){
if(!(((((key30 === "to") || (key30 === "report")) || (key30 === "key")) || (key30 === "with")) || (key30 === "subject"))){
vErrors = fail(vErrors, instancePath+"/observe", "#/allOf/15/then/properties/observe/additionalProperties", "additionalProperties", {additionalProperty: key30}, "must NOT have additional properties");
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
if(!(validate39(data55.with, {instancePath:instancePath+"/observe/with",parentData:data55,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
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
vErrors = fail(vErrors, instancePath+"/observe", "#/allOf/15/then/properties/observe/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/15/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid16 = _errs207 === errors;
valid59 = _valid16;
}
if(!valid59){
vErrors = fail(vErrors, instancePath, "#/allOf/15/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/16/then/required", "required", {missingProperty: "withdraw"}, "must have required property '"+"withdraw"+"'");
errors++;
}
for(const key31 in data){
if(!(key31 === "withdraw")){
vErrors = fail(vErrors, instancePath, "#/allOf/16/then/additionalProperties", "additionalProperties", {additionalProperty: key31}, "must NOT have additional properties");
errors++;
}
}
if(data.withdraw !== undefined){
let data61 = data.withdraw;
if(data61 && typeof data61 == "object" && !Array.isArray(data61)){
if(data61.to === undefined){
vErrors = fail(vErrors, instancePath+"/withdraw", "#/allOf/16/then/properties/withdraw/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
if(data61.report === undefined){
vErrors = fail(vErrors, instancePath+"/withdraw", "#/allOf/16/then/properties/withdraw/required", "required", {missingProperty: "report"}, "must have required property '"+"report"+"'");
errors++;
}
for(const key32 in data61){
if(!(((key32 === "to") || (key32 === "report")) || (key32 === "key"))){
vErrors = fail(vErrors, instancePath+"/withdraw", "#/allOf/16/then/properties/withdraw/additionalProperties", "additionalProperties", {additionalProperty: key32}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/withdraw", "#/allOf/16/then/properties/withdraw/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/16/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid17 = _errs221 === errors;
valid62 = _valid17;
}
if(!valid62){
vErrors = fail(vErrors, instancePath, "#/allOf/16/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/17/then/required", "required", {missingProperty: "forget"}, "must have required property '"+"forget"+"'");
errors++;
}
for(const key33 in data){
if(!(key33 === "forget")){
vErrors = fail(vErrors, instancePath, "#/allOf/17/then/additionalProperties", "additionalProperties", {additionalProperty: key33}, "must NOT have additional properties");
errors++;
}
}
if(data.forget !== undefined){
let data65 = data.forget;
if(data65 && typeof data65 == "object" && !Array.isArray(data65)){
if(data65.to === undefined){
vErrors = fail(vErrors, instancePath+"/forget", "#/allOf/17/then/properties/forget/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
if(data65.report === undefined){
vErrors = fail(vErrors, instancePath+"/forget", "#/allOf/17/then/properties/forget/required", "required", {missingProperty: "report"}, "must have required property '"+"report"+"'");
errors++;
}
for(const key34 in data65){
if(!(((key34 === "to") || (key34 === "report")) || (key34 === "key"))){
vErrors = fail(vErrors, instancePath+"/forget", "#/allOf/17/then/properties/forget/additionalProperties", "additionalProperties", {additionalProperty: key34}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/forget", "#/allOf/17/then/properties/forget/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/17/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid18 = _errs233 === errors;
valid65 = _valid18;
}
if(!valid65){
vErrors = fail(vErrors, instancePath, "#/allOf/17/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/18/then/required", "required", {missingProperty: "replaceMemory"}, "must have required property '"+"replaceMemory"+"'");
errors++;
}
for(const key35 in data){
if(!(key35 === "replaceMemory")){
vErrors = fail(vErrors, instancePath, "#/allOf/18/then/additionalProperties", "additionalProperties", {additionalProperty: key35}, "must NOT have additional properties");
errors++;
}
}
if(data.replaceMemory !== undefined){
let data69 = data.replaceMemory;
if(data69 && typeof data69 == "object" && !Array.isArray(data69)){
if(data69.to === undefined){
vErrors = fail(vErrors, instancePath+"/replaceMemory", "#/allOf/18/then/properties/replaceMemory/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
if(data69.report === undefined){
vErrors = fail(vErrors, instancePath+"/replaceMemory", "#/allOf/18/then/properties/replaceMemory/required", "required", {missingProperty: "report"}, "must have required property '"+"report"+"'");
errors++;
}
if(data69.key === undefined){
vErrors = fail(vErrors, instancePath+"/replaceMemory", "#/allOf/18/then/properties/replaceMemory/required", "required", {missingProperty: "key"}, "must have required property '"+"key"+"'");
errors++;
}
if(data69.with === undefined){
vErrors = fail(vErrors, instancePath+"/replaceMemory", "#/allOf/18/then/properties/replaceMemory/required", "required", {missingProperty: "with"}, "must have required property '"+"with"+"'");
errors++;
}
for(const key36 in data69){
if(!((((key36 === "to") || (key36 === "report")) || (key36 === "key")) || (key36 === "with"))){
vErrors = fail(vErrors, instancePath+"/replaceMemory", "#/allOf/18/then/properties/replaceMemory/additionalProperties", "additionalProperties", {additionalProperty: key36}, "must NOT have additional properties");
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
if(!(validate39(data69.with, {instancePath:instancePath+"/replaceMemory/with",parentData:data69,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/replaceMemory", "#/allOf/18/then/properties/replaceMemory/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/18/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid19 = _errs245 === errors;
valid68 = _valid19;
}
if(!valid68){
vErrors = fail(vErrors, instancePath, "#/allOf/18/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/19/then/required", "required", {missingProperty: "fabricate"}, "must have required property '"+"fabricate"+"'");
errors++;
}
for(const key37 in data){
if(!(key37 === "fabricate")){
vErrors = fail(vErrors, instancePath, "#/allOf/19/then/additionalProperties", "additionalProperties", {additionalProperty: key37}, "must NOT have additional properties");
errors++;
}
}
if(data.fabricate !== undefined){
let data74 = data.fabricate;
if(data74 && typeof data74 == "object" && !Array.isArray(data74)){
if(data74.to === undefined){
vErrors = fail(vErrors, instancePath+"/fabricate", "#/allOf/19/then/properties/fabricate/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
if(data74.report === undefined){
vErrors = fail(vErrors, instancePath+"/fabricate", "#/allOf/19/then/properties/fabricate/required", "required", {missingProperty: "report"}, "must have required property '"+"report"+"'");
errors++;
}
if(data74.key === undefined){
vErrors = fail(vErrors, instancePath+"/fabricate", "#/allOf/19/then/properties/fabricate/required", "required", {missingProperty: "key"}, "must have required property '"+"key"+"'");
errors++;
}
if(data74.with === undefined){
vErrors = fail(vErrors, instancePath+"/fabricate", "#/allOf/19/then/properties/fabricate/required", "required", {missingProperty: "with"}, "must have required property '"+"with"+"'");
errors++;
}
for(const key38 in data74){
if(!((((key38 === "to") || (key38 === "report")) || (key38 === "key")) || (key38 === "with"))){
vErrors = fail(vErrors, instancePath+"/fabricate", "#/allOf/19/then/properties/fabricate/additionalProperties", "additionalProperties", {additionalProperty: key38}, "must NOT have additional properties");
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
if(!(validate39(data74.with, {instancePath:instancePath+"/fabricate/with",parentData:data74,parentDataProperty:"with",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/fabricate", "#/allOf/19/then/properties/fabricate/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/19/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid20 = _errs258 === errors;
valid71 = _valid20;
}
if(!valid71){
vErrors = fail(vErrors, instancePath, "#/allOf/19/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/20/then/required", "required", {missingProperty: "restoreMemory"}, "must have required property '"+"restoreMemory"+"'");
errors++;
}
for(const key39 in data){
if(!(key39 === "restoreMemory")){
vErrors = fail(vErrors, instancePath, "#/allOf/20/then/additionalProperties", "additionalProperties", {additionalProperty: key39}, "must NOT have additional properties");
errors++;
}
}
if(data.restoreMemory !== undefined){
let data79 = data.restoreMemory;
if(data79 && typeof data79 == "object" && !Array.isArray(data79)){
if(data79.to === undefined){
vErrors = fail(vErrors, instancePath+"/restoreMemory", "#/allOf/20/then/properties/restoreMemory/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
if(data79.report === undefined){
vErrors = fail(vErrors, instancePath+"/restoreMemory", "#/allOf/20/then/properties/restoreMemory/required", "required", {missingProperty: "report"}, "must have required property '"+"report"+"'");
errors++;
}
if(data79.key === undefined){
vErrors = fail(vErrors, instancePath+"/restoreMemory", "#/allOf/20/then/properties/restoreMemory/required", "required", {missingProperty: "key"}, "must have required property '"+"key"+"'");
errors++;
}
for(const key40 in data79){
if(!(((key40 === "to") || (key40 === "report")) || (key40 === "key"))){
vErrors = fail(vErrors, instancePath+"/restoreMemory", "#/allOf/20/then/properties/restoreMemory/additionalProperties", "additionalProperties", {additionalProperty: key40}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/restoreMemory", "#/allOf/20/then/properties/restoreMemory/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/20/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid21 = _errs271 === errors;
valid74 = _valid21;
}
if(!valid74){
vErrors = fail(vErrors, instancePath, "#/allOf/20/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/21/then/required", "required", {missingProperty: "validate"}, "must have required property '"+"validate"+"'");
errors++;
}
for(const key41 in data){
if(!(key41 === "validate")){
vErrors = fail(vErrors, instancePath, "#/allOf/21/then/additionalProperties", "additionalProperties", {additionalProperty: key41}, "must NOT have additional properties");
errors++;
}
}
if(data.validate !== undefined){
if(true !== data.validate){
vErrors = fail(vErrors, instancePath+"/validate", "#/allOf/21/then/properties/validate/const", "const", {allowedValue: true}, "must be equal to constant");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/21/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid22 = _errs283 === errors;
valid77 = _valid22;
}
if(!valid77){
vErrors = fail(vErrors, instancePath, "#/allOf/21/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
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
vErrors = fail(vErrors, instancePath, "#/allOf/22/then/required", "required", {missingProperty: "evaluateEnd"}, "must have required property '"+"evaluateEnd"+"'");
errors++;
}
for(const key42 in data){
if(!(key42 === "evaluateEnd")){
vErrors = fail(vErrors, instancePath, "#/allOf/22/then/additionalProperties", "additionalProperties", {additionalProperty: key42}, "must NOT have additional properties");
errors++;
}
}
if(data.evaluateEnd !== undefined){
let data84 = data.evaluateEnd;
if(typeof data84 === "string"){
if(func6(data84) < 1){
vErrors = fail(vErrors, instancePath+"/evaluateEnd", "#/allOf/22/then/properties/evaluateEnd/minLength", "minLength", {limit: 1}, "must NOT have fewer than 1 characters");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/evaluateEnd", "#/allOf/22/then/properties/evaluateEnd/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/allOf/22/then/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid23 = _errs290 === errors;
valid79 = _valid23;
}
if(!valid79){
vErrors = fail(vErrors, instancePath, "#/allOf/22/if", "if", {failingKeyword: "then"}, "must match \"then\" schema");
errors++;
}
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key43 in data){
if(!(func2.call(schema11.properties, key43))){
vErrors = fail(vErrors, instancePath, "#/additionalProperties", "additionalProperties", {additionalProperty: key43}, "must NOT have additional properties");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate48.errors = vErrors;
return errors === 0;
}


function validate21(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "format"}, "must have required property '"+"format"+"'");
errors++;
}
if(data.ruleset === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "ruleset"}, "must have required property '"+"ruleset"+"'");
errors++;
}
for(const key0 in data){
if(!(func2.call(schema6.properties, key0))){
vErrors = fail(vErrors, instancePath, "#/additionalProperties", "additionalProperties", {additionalProperty: key0}, "must NOT have additional properties");
errors++;
}
}
if(data.format !== undefined){
if(4 !== data.format){
vErrors = fail(vErrors, instancePath+"/format", "#/properties/format/const", "const", {allowedValue: 4}, "must be equal to constant");
errors++;
}
}
if(data.ruleset !== undefined){
let data1 = data.ruleset;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data1.version === undefined){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/required", "required", {missingProperty: "version"}, "must have required property '"+"version"+"'");
errors++;
}
for(const key1 in data1){
if(!(((key1 === "id") || (key1 === "version")) || (key1 === "title"))){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/additionalProperties", "additionalProperties", {additionalProperty: key1}, "must NOT have additional properties");
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
vErrors = fail(vErrors, instancePath+"/ruleset/id", "#/properties/ruleset/properties/id/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/ruleset/id", "#/properties/ruleset/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data1.version !== undefined){
let data3 = data1.version;
if(typeof data3 === "string"){
if(!pattern1.test(data3)){
vErrors = fail(vErrors, instancePath+"/ruleset/version", "#/properties/ruleset/properties/version/pattern", "pattern", {pattern: "^\\d+\\.\\d+\\.\\d+$"}, "must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/ruleset/version", "#/properties/ruleset/properties/version/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
vErrors = fail(vErrors, instancePath+"/ruleset/title", "#/properties/ruleset/properties/title/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.open !== undefined){
let data5 = data.open;
if(Array.isArray(data5)){
const len0 = data5.length;
for(let i0=0; i0<len0; i0++){
if(typeof data5[i0] !== "string"){
vErrors = fail(vErrors, instancePath+"/open/" + i0, "#/properties/open/items/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/open", "#/properties/open/type", "type", {type: "array"}, "must be array");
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
vErrors = fail(vErrors, instancePath+"/modules/" + i1, "#/properties/modules/items/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/modules/" + i1, "#/properties/modules/items/type", "type", {type: "string"}, "must be string");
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
vErrors = fail(vErrors, instancePath+"/modules", "#/properties/modules/uniqueItems", "uniqueItems", {i: i2, j: j0}, "must NOT have duplicate items (items ## "+j0+" and "+i2+" are identical)");
errors++;
break;
}
indices0[item0] = i2;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/modules", "#/properties/modules/type", "type", {type: "array"}, "must be array");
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
vErrors = fail(vErrors, instancePath+"/uses/" + i3, "#/properties/uses/items/required", "required", {missingProperty: "pattern"}, "must have required property '"+"pattern"+"'");
errors++;
}
for(const key2 in data10){
if(!((key2 === "pattern") || (key2 === "with"))){
vErrors = fail(vErrors, instancePath+"/uses/" + i3, "#/properties/uses/items/additionalProperties", "additionalProperties", {additionalProperty: key2}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/uses/" + i3+"/with", "#/properties/uses/items/properties/with/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/uses/" + i3, "#/properties/uses/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/uses", "#/properties/uses/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.seats !== undefined){
let data13 = data.seats;
if(Array.isArray(data13)){
if(data13.length < 1){
vErrors = fail(vErrors, instancePath+"/seats", "#/properties/seats/minItems", "minItems", {limit: 1}, "must NOT have fewer than 1 items");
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
vErrors = fail(vErrors, instancePath+"/seats", "#/properties/seats/uniqueItems", "uniqueItems", {i: i5, j: j1}, "must NOT have duplicate items (items ## "+j1+" and "+i5+" are identical)");
errors++;
break outer0;
}
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/seats", "#/properties/seats/type", "type", {type: "array"}, "must be array");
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
vErrors = fail(vErrors, instancePath+"/enums", "#/properties/enums/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key3);
errors++;
}
}
var valid13 = _errs33 === errors;
if(!valid13){
vErrors = fail(vErrors, instancePath+"/enums", "#/properties/enums/propertyNames", "propertyNames", {propertyName: key3}, "property name must be valid");
errors++;
}
}
for(const key4 in data15){
let data16 = data15[key4];
if(Array.isArray(data16)){
if(data16.length < 1){
vErrors = fail(vErrors, instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/enums/additionalProperties/minItems", "minItems", {limit: 1}, "must NOT have fewer than 1 items");
errors++;
}
const len4 = data16.length;
for(let i6=0; i6<len4; i6++){
let data17 = data16[i6];
if(typeof data17 === "string"){
if(!pattern5.test(data17)){
vErrors = fail(vErrors, instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i6, "#/properties/enums/additionalProperties/items/pattern", "pattern", {pattern: "^[A-Za-z0-9_./-]+$"}, "must match pattern \""+"^[A-Za-z0-9_./-]+$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i6, "#/properties/enums/additionalProperties/items/type", "type", {type: "string"}, "must be string");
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
vErrors = fail(vErrors, instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/enums/additionalProperties/uniqueItems", "uniqueItems", {i: i7, j: j2}, "must NOT have duplicate items (items ## "+j2+" and "+i7+" are identical)");
errors++;
break;
}
indices1[item1] = i7;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/enums/additionalProperties/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/enums", "#/properties/enums/type", "type", {type: "object"}, "must be object");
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
vErrors = fail(vErrors, instancePath+"/tables", "#/properties/tables/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key5);
errors++;
}
}
var valid18 = _errs41 === errors;
if(!valid18){
vErrors = fail(vErrors, instancePath+"/tables", "#/properties/tables/propertyNames", "propertyNames", {propertyName: key5}, "property name must be valid");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/tables", "#/properties/tables/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.space !== undefined){
let data19 = data.space;
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
if(data19.grid === undefined){
vErrors = fail(vErrors, instancePath+"/space", "#/properties/space/required", "required", {missingProperty: "grid"}, "must have required property '"+"grid"+"'");
errors++;
}
for(const key6 in data19){
if(!(func2.call(schema6.properties.space.properties, key6))){
vErrors = fail(vErrors, instancePath+"/space", "#/properties/space/additionalProperties", "additionalProperties", {additionalProperty: key6}, "must NOT have additional properties");
errors++;
}
}
if(data19.grid !== undefined){
let data20 = data19.grid;
if(!((data20 === "square") || (data20 === "none"))){
vErrors = fail(vErrors, instancePath+"/space/grid", "#/properties/space/properties/grid/enum", "enum", {allowedValues: schema6.properties.space.properties.grid.enum}, "must be equal to one of the allowed values");
errors++;
}
}
if(data19.adjacency !== undefined){
let data21 = data19.adjacency;
if(!((data21 === 4) || (data21 === 8))){
vErrors = fail(vErrors, instancePath+"/space/adjacency", "#/properties/space/properties/adjacency/enum", "enum", {allowedValues: schema6.properties.space.properties.adjacency.enum}, "must be equal to one of the allowed values");
errors++;
}
}
if(data19.corners !== undefined){
let data22 = data19.corners;
if(!((data22 === "open") || (data22 === "closed"))){
vErrors = fail(vErrors, instancePath+"/space/corners", "#/properties/space/properties/corners/enum", "enum", {allowedValues: schema6.properties.space.properties.corners.enum}, "must be equal to one of the allowed values");
errors++;
}
}
if(data19.unit !== undefined){
let data23 = data19.unit;
if(!((typeof data23 == "number") && (!(data23 % 1) && !isNaN(data23)))){
vErrors = fail(vErrors, instancePath+"/space/unit", "#/properties/space/properties/unit/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data23 == "number"){
if(data23 < 1 || isNaN(data23)){
vErrors = fail(vErrors, instancePath+"/space/unit", "#/properties/space/properties/unit/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
if(data19.increment !== undefined){
let data24 = data19.increment;
if(!((typeof data24 == "number") && (!(data24 % 1) && !isNaN(data24)))){
vErrors = fail(vErrors, instancePath+"/space/increment", "#/properties/space/properties/increment/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data24 == "number"){
if(data24 < 1 || isNaN(data24)){
vErrors = fail(vErrors, instancePath+"/space/increment", "#/properties/space/properties/increment/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
if(data19.vertical !== undefined){
if(typeof data19.vertical !== "boolean"){
vErrors = fail(vErrors, instancePath+"/space/vertical", "#/properties/space/properties/vertical/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
if(data19.width !== undefined){
let data26 = data19.width;
if(!((typeof data26 == "number") && (!(data26 % 1) && !isNaN(data26)))){
vErrors = fail(vErrors, instancePath+"/space/width", "#/properties/space/properties/width/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data26 == "number"){
if(data26 < 1 || isNaN(data26)){
vErrors = fail(vErrors, instancePath+"/space/width", "#/properties/space/properties/width/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
if(data19.height !== undefined){
let data27 = data19.height;
if(!((typeof data27 == "number") && (!(data27 % 1) && !isNaN(data27)))){
vErrors = fail(vErrors, instancePath+"/space/height", "#/properties/space/properties/height/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data27 == "number"){
if(data27 < 1 || isNaN(data27)){
vErrors = fail(vErrors, instancePath+"/space/height", "#/properties/space/properties/height/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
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
vErrors = fail(vErrors, instancePath+"/space/layers", "#/properties/space/properties/layers/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key7);
errors++;
}
}
var valid20 = _errs61 === errors;
if(!valid20){
vErrors = fail(vErrors, instancePath+"/space/layers", "#/properties/space/properties/layers/propertyNames", "propertyNames", {propertyName: key7}, "property name must be valid");
errors++;
}
}
for(const key8 in data28){
let data29 = data28[key8];
if(data29 && typeof data29 == "object" && !Array.isArray(data29)){
if(data29.type === undefined){
vErrors = fail(vErrors, instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/layers/additionalProperties/required", "required", {missingProperty: "type"}, "must have required property '"+"type"+"'");
errors++;
}
if(data29.default === undefined){
vErrors = fail(vErrors, instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/layers/additionalProperties/required", "required", {missingProperty: "default"}, "must have required property '"+"default"+"'");
errors++;
}
for(const key9 in data29){
if(!(((((key9 === "type") || (key9 === "default")) || (key9 === "mutable")) || (key9 === "doc")) || (key9 === "public"))){
vErrors = fail(vErrors, instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/layers/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key9}, "must NOT have additional properties");
errors++;
}
}
if(data29.type !== undefined){
if(typeof data29.type !== "string"){
vErrors = fail(vErrors, instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/type", "#/properties/space/properties/layers/additionalProperties/properties/type/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data29.mutable !== undefined){
if(typeof data29.mutable !== "boolean"){
vErrors = fail(vErrors, instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/mutable", "#/properties/space/properties/layers/additionalProperties/properties/mutable/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
if(data29.doc !== undefined){
if(typeof data29.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/space/properties/layers/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data29.public !== undefined){
if(typeof data29.public !== "boolean"){
vErrors = fail(vErrors, instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/public", "#/properties/space/properties/layers/additionalProperties/properties/public/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/layers/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/layers", "#/properties/space/properties/layers/type", "type", {type: "object"}, "must be object");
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
vErrors = fail(vErrors, instancePath+"/space/size", "#/properties/space/properties/size/additionalProperties", "additionalProperties", {additionalProperty: key10}, "must NOT have additional properties");
errors++;
}
}
if(data36.min !== undefined){
let data37 = data36.min;
if(Array.isArray(data37)){
if(data37.length > 3){
vErrors = fail(vErrors, instancePath+"/space/size/min", "#/properties/space/properties/size/properties/min/maxItems", "maxItems", {limit: 3}, "must NOT have more than 3 items");
errors++;
}
if(data37.length < 2){
vErrors = fail(vErrors, instancePath+"/space/size/min", "#/properties/space/properties/size/properties/min/minItems", "minItems", {limit: 2}, "must NOT have fewer than 2 items");
errors++;
}
const len5 = data37.length;
for(let i8=0; i8<len5; i8++){
let data38 = data37[i8];
if(!((typeof data38 == "number") && (!(data38 % 1) && !isNaN(data38)))){
vErrors = fail(vErrors, instancePath+"/space/size/min/" + i8, "#/properties/space/properties/size/properties/min/items/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data38 == "number"){
if(data38 < 1 || isNaN(data38)){
vErrors = fail(vErrors, instancePath+"/space/size/min/" + i8, "#/properties/space/properties/size/properties/min/items/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/size/min", "#/properties/space/properties/size/properties/min/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data36.max !== undefined){
let data39 = data36.max;
if(Array.isArray(data39)){
if(data39.length > 3){
vErrors = fail(vErrors, instancePath+"/space/size/max", "#/properties/space/properties/size/properties/max/maxItems", "maxItems", {limit: 3}, "must NOT have more than 3 items");
errors++;
}
if(data39.length < 2){
vErrors = fail(vErrors, instancePath+"/space/size/max", "#/properties/space/properties/size/properties/max/minItems", "minItems", {limit: 2}, "must NOT have fewer than 2 items");
errors++;
}
const len6 = data39.length;
for(let i9=0; i9<len6; i9++){
let data40 = data39[i9];
if(!((typeof data40 == "number") && (!(data40 % 1) && !isNaN(data40)))){
vErrors = fail(vErrors, instancePath+"/space/size/max/" + i9, "#/properties/space/properties/size/properties/max/items/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data40 == "number"){
if(data40 < 1 || isNaN(data40)){
vErrors = fail(vErrors, instancePath+"/space/size/max/" + i9, "#/properties/space/properties/size/properties/max/items/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/size/max", "#/properties/space/properties/size/properties/max/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/size", "#/properties/space/properties/size/type", "type", {type: "object"}, "must be object");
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
vErrors = fail(vErrors, instancePath+"/space/checks/" + i10, "#/properties/space/properties/checks/items/required", "required", {missingProperty: "that"}, "must have required property '"+"that"+"'");
errors++;
}
if(data42.message === undefined){
vErrors = fail(vErrors, instancePath+"/space/checks/" + i10, "#/properties/space/properties/checks/items/required", "required", {missingProperty: "message"}, "must have required property '"+"message"+"'");
errors++;
}
for(const key11 in data42){
if(!((key11 === "that") || (key11 === "message"))){
vErrors = fail(vErrors, instancePath+"/space/checks/" + i10, "#/properties/space/properties/checks/items/additionalProperties", "additionalProperties", {additionalProperty: key11}, "must NOT have additional properties");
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
vErrors = fail(vErrors, instancePath+"/space/checks/" + i10+"/message", "#/properties/space/properties/checks/items/properties/message/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/checks/" + i10, "#/properties/space/properties/checks/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/checks", "#/properties/space/properties/checks/type", "type", {type: "array"}, "must be array");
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
vErrors = fail(vErrors, instancePath+"/space/places", "#/properties/space/properties/places/uniqueItems", "uniqueItems", {i: i12, j: j3}, "must NOT have duplicate items (items ## "+j3+" and "+i12+" are identical)");
errors++;
break outer1;
}
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/places", "#/properties/space/properties/places/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data19.map !== undefined){
let data47 = data19.map;
if(data47 && typeof data47 == "object" && !Array.isArray(data47)){
if(data47.standard === undefined){
vErrors = fail(vErrors, instancePath+"/space/map", "#/properties/space/properties/map/required", "required", {missingProperty: "standard"}, "must have required property '"+"standard"+"'");
errors++;
}
for(const key12 in data47){
if(!((key12 === "standard") || (key12 === "only"))){
vErrors = fail(vErrors, instancePath+"/space/map", "#/properties/space/properties/map/additionalProperties", "additionalProperties", {additionalProperty: key12}, "must NOT have additional properties");
errors++;
}
}
if(data47.standard !== undefined){
let data48 = data47.standard;
if(typeof data48 === "string"){
if(!pattern0.test(data48)){
vErrors = fail(vErrors, instancePath+"/space/map/standard", "#/properties/space/properties/map/properties/standard/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/map/standard", "#/properties/space/properties/map/properties/standard/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data47.only !== undefined){
if(typeof data47.only !== "boolean"){
vErrors = fail(vErrors, instancePath+"/space/map/only", "#/properties/space/properties/map/properties/only/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/map", "#/properties/space/properties/map/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data19.levels !== undefined){
let data50 = data19.levels;
if(!((typeof data50 == "number") && (!(data50 % 1) && !isNaN(data50)))){
vErrors = fail(vErrors, instancePath+"/space/levels", "#/properties/space/properties/levels/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data50 == "number"){
if(data50 < 1 || isNaN(data50)){
vErrors = fail(vErrors, instancePath+"/space/levels", "#/properties/space/properties/levels/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
if(data19.paths !== undefined){
let data51 = data19.paths;
if(data51 && typeof data51 == "object" && !Array.isArray(data51)){
for(const key13 in data51){
const _errs109 = errors;
if(typeof key13 === "string"){
if(!pattern3.test(key13)){
vErrors = fail(vErrors, instancePath+"/space/paths", "#/properties/space/properties/paths/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key13);
errors++;
}
}
var valid35 = _errs109 === errors;
if(!valid35){
vErrors = fail(vErrors, instancePath+"/space/paths", "#/properties/space/properties/paths/propertyNames", "propertyNames", {propertyName: key13}, "property name must be valid");
errors++;
}
}
for(const key14 in data51){
let data52 = data51[key14];
if(data52 && typeof data52 == "object" && !Array.isArray(data52)){
if(data52.cost === undefined){
vErrors = fail(vErrors, instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/paths/additionalProperties/required", "required", {missingProperty: "cost"}, "must have required property '"+"cost"+"'");
errors++;
}
for(const key15 in data52){
if(!(((((((key15 === "params") || (key15 === "step")) || (key15 === "cost")) || (key15 === "passable")) || (key15 === "nextState")) || (key15 === "state")) || (key15 === "doc"))){
vErrors = fail(vErrors, instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/paths/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key15}, "must NOT have additional properties");
errors++;
}
}
if(data52.params !== undefined){
if(!(validate30(data52.params, {instancePath:instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",parentData:data52,parentDataProperty:"params",rootData}))){
vErrors = vErrors === null ? validate30.errors : vErrors.concat(validate30.errors);
errors = vErrors.length;
}
}
if(data52.step !== undefined){
if(!(validate25(data52.step, {instancePath:instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/step",parentData:data52,parentDataProperty:"step",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data52.cost !== undefined){
if(!(validate25(data52.cost, {instancePath:instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/cost",parentData:data52,parentDataProperty:"cost",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data52.passable !== undefined){
if(!(validate25(data52.passable, {instancePath:instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/passable",parentData:data52,parentDataProperty:"passable",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data52.nextState !== undefined){
if(!(validate25(data52.nextState, {instancePath:instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/nextState",parentData:data52,parentDataProperty:"nextState",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data52.state !== undefined){
let data58 = data52.state;
if(data58 && typeof data58 == "object" && !Array.isArray(data58)){
if(data58.type === undefined){
vErrors = fail(vErrors, instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/state", "#/properties/space/properties/paths/additionalProperties/properties/state/required", "required", {missingProperty: "type"}, "must have required property '"+"type"+"'");
errors++;
}
if(data58.init === undefined){
vErrors = fail(vErrors, instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/state", "#/properties/space/properties/paths/additionalProperties/properties/state/required", "required", {missingProperty: "init"}, "must have required property '"+"init"+"'");
errors++;
}
for(const key16 in data58){
if(!((key16 === "type") || (key16 === "init"))){
vErrors = fail(vErrors, instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/state", "#/properties/space/properties/paths/additionalProperties/properties/state/additionalProperties", "additionalProperties", {additionalProperty: key16}, "must NOT have additional properties");
errors++;
}
}
if(data58.type !== undefined){
if(typeof data58.type !== "string"){
vErrors = fail(vErrors, instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/state/type", "#/properties/space/properties/paths/additionalProperties/properties/state/properties/type/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/state", "#/properties/space/properties/paths/additionalProperties/properties/state/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data52.doc !== undefined){
if(typeof data52.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/space/properties/paths/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/paths/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/paths/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/paths", "#/properties/space/properties/paths/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space", "#/properties/space/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.globals !== undefined){
let data61 = data.globals;
if(data61 && typeof data61 == "object" && !Array.isArray(data61)){
for(const key17 in data61){
const _errs128 = errors;
if(typeof key17 === "string"){
if(!pattern3.test(key17)){
vErrors = fail(vErrors, instancePath+"/globals", "#/properties/globals/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key17);
errors++;
}
}
var valid39 = _errs128 === errors;
if(!valid39){
vErrors = fail(vErrors, instancePath+"/globals", "#/properties/globals/propertyNames", "propertyNames", {propertyName: key17}, "property name must be valid");
errors++;
}
}
for(const key18 in data61){
let data62 = data61[key18];
if((typeof data62 !== "string") && (!(data62 && typeof data62 == "object" && !Array.isArray(data62)))){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/globals/additionalProperties/type", "type", {type: schema6.properties.globals.additionalProperties.type}, "must be string,object");
errors++;
}
if(data62 && typeof data62 == "object" && !Array.isArray(data62)){
if(data62.type === undefined){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/globals/additionalProperties/required", "required", {missingProperty: "type"}, "must have required property '"+"type"+"'");
errors++;
}
for(const key19 in data62){
if(!((((((key19 === "type") || (key19 === "default")) || (key19 === "init")) || (key19 === "visible")) || (key19 === "doc")) || (key19 === "public"))){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/globals/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key19}, "must NOT have additional properties");
errors++;
}
}
if(data62.type !== undefined){
if(typeof data62.type !== "string"){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1")+"/type", "#/properties/globals/additionalProperties/properties/type/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data62.init !== undefined){
let data64 = data62.init;
if(((typeof data64 !== "string") && (!(typeof data64 == "number"))) && (typeof data64 !== "boolean")){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1")+"/init", "#/properties/globals/additionalProperties/properties/init/type", "type", {type: schema6.properties.globals.additionalProperties.properties.init.type}, "must be string,number,boolean");
errors++;
}
}
if(data62.visible !== undefined){
let data65 = data62.visible;
if((((typeof data65 !== "string") && (!(typeof data65 == "number"))) && (typeof data65 !== "boolean")) && (!(data65 && typeof data65 == "object" && !Array.isArray(data65)))){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible", "#/properties/globals/additionalProperties/properties/visible/type", "type", {type: schema6.properties.globals.additionalProperties.properties.visible.type}, "must be string,number,boolean,object");
errors++;
}
if(data65 && typeof data65 == "object" && !Array.isArray(data65)){
for(const key20 in data65){
const _errs139 = errors;
if(typeof key20 === "string"){
if(!pattern3.test(key20)){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible", "#/properties/globals/additionalProperties/properties/visible/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key20);
errors++;
}
}
var valid42 = _errs139 === errors;
if(!valid42){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible", "#/properties/globals/additionalProperties/properties/visible/propertyNames", "propertyNames", {propertyName: key20}, "property name must be valid");
errors++;
}
}
for(const key21 in data65){
let data66 = data65[key21];
if(((typeof data66 !== "string") && (!(typeof data66 == "number"))) && (typeof data66 !== "boolean")){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key21.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/globals/additionalProperties/properties/visible/additionalProperties/type", "type", {type: schema6.properties.globals.additionalProperties.properties.visible.additionalProperties.type}, "must be string,number,boolean");
errors++;
}
}
}
}
if(data62.doc !== undefined){
if(typeof data62.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/globals/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data62.public !== undefined){
if(typeof data62.public !== "boolean"){
vErrors = fail(vErrors, instancePath+"/globals/" + key18.replace(/~/g, "~0").replace(/\//g, "~1")+"/public", "#/properties/globals/additionalProperties/properties/public/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/globals", "#/properties/globals/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.kinds !== undefined){
let data69 = data.kinds;
if(data69 && typeof data69 == "object" && !Array.isArray(data69)){
for(const key22 in data69){
const _errs149 = errors;
if(typeof key22 === "string"){
if(!pattern3.test(key22)){
vErrors = fail(vErrors, instancePath+"/kinds", "#/properties/kinds/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key22);
errors++;
}
}
var valid44 = _errs149 === errors;
if(!valid44){
vErrors = fail(vErrors, instancePath+"/kinds", "#/properties/kinds/propertyNames", "propertyNames", {propertyName: key22}, "property name must be valid");
errors++;
}
}
for(const key23 in data69){
let data70 = data69[key23];
if(data70 && typeof data70 == "object" && !Array.isArray(data70)){
for(const key24 in data70){
if(!((((((((key24 === "doc") || (key24 === "agent")) || (key24 === "visible")) || (key24 === "fields")) || (key24 === "derived")) || (key24 === "checks")) || (key24 === "public")) || (key24 === "content"))){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/kinds/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key24}, "must NOT have additional properties");
errors++;
}
}
if(data70.doc !== undefined){
if(typeof data70.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/kinds/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data70.agent !== undefined){
let data72 = data70.agent;
if(data72 && typeof data72 == "object" && !Array.isArray(data72)){
if(data72.seat === undefined){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent", "#/properties/kinds/additionalProperties/properties/agent/required", "required", {missingProperty: "seat"}, "must have required property '"+"seat"+"'");
errors++;
}
for(const key25 in data72){
if(!(key25 === "seat")){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent", "#/properties/kinds/additionalProperties/properties/agent/additionalProperties", "additionalProperties", {additionalProperty: key25}, "must NOT have additional properties");
errors++;
}
}
if(data72.seat !== undefined){
if(!(validate22(data72.seat, {instancePath:instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/seat",parentData:data72,parentDataProperty:"seat",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent", "#/properties/kinds/additionalProperties/properties/agent/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data70.visible !== undefined){
let data74 = data70.visible;
if((((typeof data74 !== "string") && (!(typeof data74 == "number"))) && (typeof data74 !== "boolean")) && (!(data74 && typeof data74 == "object" && !Array.isArray(data74)))){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible", "#/properties/kinds/additionalProperties/properties/visible/type", "type", {type: schema6.properties.kinds.additionalProperties.properties.visible.type}, "must be string,number,boolean,object");
errors++;
}
if(data74 && typeof data74 == "object" && !Array.isArray(data74)){
for(const key26 in data74){
const _errs162 = errors;
if(typeof key26 === "string"){
if(!pattern3.test(key26)){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible", "#/properties/kinds/additionalProperties/properties/visible/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key26);
errors++;
}
}
var valid48 = _errs162 === errors;
if(!valid48){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible", "#/properties/kinds/additionalProperties/properties/visible/propertyNames", "propertyNames", {propertyName: key26}, "property name must be valid");
errors++;
}
}
for(const key27 in data74){
let data75 = data74[key27];
if(((typeof data75 !== "string") && (!(typeof data75 == "number"))) && (typeof data75 !== "boolean")){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key27.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/kinds/additionalProperties/properties/visible/additionalProperties/type", "type", {type: schema6.properties.kinds.additionalProperties.properties.visible.additionalProperties.type}, "must be string,number,boolean");
errors++;
}
}
}
}
if(data70.fields !== undefined){
let data76 = data70.fields;
if(data76 && typeof data76 == "object" && !Array.isArray(data76)){
for(const key28 in data76){
const _errs168 = errors;
if(typeof key28 === "string"){
if(!pattern3.test(key28)){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields", "#/properties/kinds/additionalProperties/properties/fields/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key28);
errors++;
}
}
var valid50 = _errs168 === errors;
if(!valid50){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields", "#/properties/kinds/additionalProperties/properties/fields/propertyNames", "propertyNames", {propertyName: key28}, "property name must be valid");
errors++;
}
}
for(const key29 in data76){
let data77 = data76[key29];
if((typeof data77 !== "string") && (!(data77 && typeof data77 == "object" && !Array.isArray(data77)))){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/type", "type", {type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.type}, "must be string,object");
errors++;
}
if(data77 && typeof data77 == "object" && !Array.isArray(data77)){
if(data77.type === undefined){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/required", "required", {missingProperty: "type"}, "must have required property '"+"type"+"'");
errors++;
}
for(const key30 in data77){
if(!(((((((key30 === "type") || (key30 === "default")) || (key30 === "init")) || (key30 === "visible")) || (key30 === "doc")) || (key30 === "public")) || (key30 === "carry"))){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key30}, "must NOT have additional properties");
errors++;
}
}
if(data77.type !== undefined){
if(typeof data77.type !== "string"){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1")+"/type", "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/type/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data77.init !== undefined){
let data79 = data77.init;
if(((typeof data79 !== "string") && (!(typeof data79 == "number"))) && (typeof data79 !== "boolean")){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1")+"/init", "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/init/type", "type", {type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.init.type}, "must be string,number,boolean");
errors++;
}
}
if(data77.visible !== undefined){
let data80 = data77.visible;
if((((typeof data80 !== "string") && (!(typeof data80 == "number"))) && (typeof data80 !== "boolean")) && (!(data80 && typeof data80 == "object" && !Array.isArray(data80)))){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible", "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/type", "type", {type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.visible.type}, "must be string,number,boolean,object");
errors++;
}
if(data80 && typeof data80 == "object" && !Array.isArray(data80)){
for(const key31 in data80){
const _errs179 = errors;
if(typeof key31 === "string"){
if(!pattern3.test(key31)){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible", "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key31);
errors++;
}
}
var valid53 = _errs179 === errors;
if(!valid53){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible", "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/propertyNames", "propertyNames", {propertyName: key31}, "property name must be valid");
errors++;
}
}
for(const key32 in data80){
let data81 = data80[key32];
if(((typeof data81 !== "string") && (!(typeof data81 == "number"))) && (typeof data81 !== "boolean")){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key32.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/visible/additionalProperties/type", "type", {type: schema6.properties.kinds.additionalProperties.properties.fields.additionalProperties.properties.visible.additionalProperties.type}, "must be string,number,boolean");
errors++;
}
}
}
}
if(data77.doc !== undefined){
if(typeof data77.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data77.public !== undefined){
if(typeof data77.public !== "boolean"){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1")+"/public", "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/public/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
if(data77.carry !== undefined){
if(typeof data77.carry !== "boolean"){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key29.replace(/~/g, "~0").replace(/\//g, "~1")+"/carry", "#/properties/kinds/additionalProperties/properties/fields/additionalProperties/properties/carry/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields", "#/properties/kinds/additionalProperties/properties/fields/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data70.derived !== undefined){
let data85 = data70.derived;
if(data85 && typeof data85 == "object" && !Array.isArray(data85)){
for(const key33 in data85){
const _errs191 = errors;
if(typeof key33 === "string"){
if(!pattern3.test(key33)){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived", "#/properties/kinds/additionalProperties/properties/derived/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key33);
errors++;
}
}
var valid55 = _errs191 === errors;
if(!valid55){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived", "#/properties/kinds/additionalProperties/properties/derived/propertyNames", "propertyNames", {propertyName: key33}, "property name must be valid");
errors++;
}
}
for(const key34 in data85){
let data86 = data85[key34];
if(data86 && typeof data86 == "object" && !Array.isArray(data86)){
for(const key35 in data86){
if(!((((((key35 === "type") || (key35 === "value")) || (key35 === "each")) || (key35 === "doc")) || (key35 === "combine")) || (key35 === "sources"))){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/kinds/additionalProperties/properties/derived/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key35}, "must NOT have additional properties");
errors++;
}
}
if(data86.type !== undefined){
if(typeof data86.type !== "string"){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/type", "#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/type/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data86.value !== undefined){
if(!(validate25(data86.value, {instancePath:instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/value",parentData:data86,parentDataProperty:"value",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data86.each !== undefined){
if(!(validate22(data86.each, {instancePath:instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/each",parentData:data86,parentDataProperty:"each",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data86.doc !== undefined){
if(typeof data86.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data86.combine !== undefined){
let data91 = data86.combine;
if(!(((((data91 === "sum") || (data91 === "max")) || (data91 === "min")) || (data91 === "any")) || (data91 === "all"))){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/combine", "#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/combine/enum", "enum", {allowedValues: schema6.properties.kinds.additionalProperties.properties.derived.additionalProperties.properties.combine.enum}, "must be equal to one of the allowed values");
errors++;
}
}
if(data86.sources !== undefined){
if(!(validate39(data86.sources, {instancePath:instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/sources",parentData:data86,parentDataProperty:"sources",rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/kinds/additionalProperties/properties/derived/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived", "#/properties/kinds/additionalProperties/properties/derived/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data70.checks !== undefined){
let data93 = data70.checks;
if(Array.isArray(data93)){
const len9 = data93.length;
for(let i13=0; i13<len9; i13++){
let data94 = data93[i13];
if(data94 && typeof data94 == "object" && !Array.isArray(data94)){
if(data94.that === undefined){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13, "#/properties/kinds/additionalProperties/properties/checks/items/required", "required", {missingProperty: "that"}, "must have required property '"+"that"+"'");
errors++;
}
if(data94.message === undefined){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13, "#/properties/kinds/additionalProperties/properties/checks/items/required", "required", {missingProperty: "message"}, "must have required property '"+"message"+"'");
errors++;
}
for(const key36 in data94){
if(!((key36 === "that") || (key36 === "message"))){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13, "#/properties/kinds/additionalProperties/properties/checks/items/additionalProperties", "additionalProperties", {additionalProperty: key36}, "must NOT have additional properties");
errors++;
}
}
if(data94.that !== undefined){
if(!(validate25(data94.that, {instancePath:instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13+"/that",parentData:data94,parentDataProperty:"that",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data94.message !== undefined){
if(typeof data94.message !== "string"){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13+"/message", "#/properties/kinds/additionalProperties/properties/checks/items/properties/message/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i13, "#/properties/kinds/additionalProperties/properties/checks/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks", "#/properties/kinds/additionalProperties/properties/checks/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data70.public !== undefined){
if(typeof data70.public !== "boolean"){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/public", "#/properties/kinds/additionalProperties/properties/public/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
if(data70.content !== undefined){
let data98 = data70.content;
if(!((data98 === "template") || (data98 === "shared"))){
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1")+"/content", "#/properties/kinds/additionalProperties/properties/content/enum", "enum", {allowedValues: schema6.properties.kinds.additionalProperties.properties.content.enum}, "must be equal to one of the allowed values");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/kinds/" + key23.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/kinds/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/kinds", "#/properties/kinds/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.relations !== undefined){
let data99 = data.relations;
if(data99 && typeof data99 == "object" && !Array.isArray(data99)){
for(const key37 in data99){
const _errs217 = errors;
if(typeof key37 === "string"){
if(!pattern3.test(key37)){
vErrors = fail(vErrors, instancePath+"/relations", "#/properties/relations/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key37);
errors++;
}
}
var valid61 = _errs217 === errors;
if(!valid61){
vErrors = fail(vErrors, instancePath+"/relations", "#/properties/relations/propertyNames", "propertyNames", {propertyName: key37}, "property name must be valid");
errors++;
}
}
for(const key38 in data99){
let data100 = data99[key38];
if(data100 && typeof data100 == "object" && !Array.isArray(data100)){
if(data100.from === undefined){
vErrors = fail(vErrors, instancePath+"/relations/" + key38.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/relations/additionalProperties/required", "required", {missingProperty: "from"}, "must have required property '"+"from"+"'");
errors++;
}
if(data100.to === undefined){
vErrors = fail(vErrors, instancePath+"/relations/" + key38.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/relations/additionalProperties/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
for(const key39 in data100){
if(!((((key39 === "from") || (key39 === "to")) || (key39 === "inverse")) || (key39 === "doc"))){
vErrors = fail(vErrors, instancePath+"/relations/" + key38.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/relations/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key39}, "must NOT have additional properties");
errors++;
}
}
if(data100.from !== undefined){
if(!(validate22(data100.from, {instancePath:instancePath+"/relations/" + key38.replace(/~/g, "~0").replace(/\//g, "~1")+"/from",parentData:data100,parentDataProperty:"from",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data100.to !== undefined){
if(!(validate22(data100.to, {instancePath:instancePath+"/relations/" + key38.replace(/~/g, "~0").replace(/\//g, "~1")+"/to",parentData:data100,parentDataProperty:"to",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data100.inverse !== undefined){
if(!(validate22(data100.inverse, {instancePath:instancePath+"/relations/" + key38.replace(/~/g, "~0").replace(/\//g, "~1")+"/inverse",parentData:data100,parentDataProperty:"inverse",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data100.doc !== undefined){
if(typeof data100.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/relations/" + key38.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/relations/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/relations/" + key38.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/relations/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/relations", "#/properties/relations/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.signals !== undefined){
let data105 = data.signals;
if(data105 && typeof data105 == "object" && !Array.isArray(data105)){
for(const key40 in data105){
const _errs229 = errors;
if(typeof key40 === "string"){
if(!pattern20.test(key40)){
vErrors = fail(vErrors, instancePath+"/signals", "#/properties/signals/propertyNames/pattern", "pattern", {pattern: namePattern1}, "must match pattern \""+namePattern1+"\"", key40);
errors++;
}
}
var valid64 = _errs229 === errors;
if(!valid64){
vErrors = fail(vErrors, instancePath+"/signals", "#/properties/signals/propertyNames", "propertyNames", {propertyName: key40}, "property name must be valid");
errors++;
}
}
for(const key41 in data105){
let data106 = data105[key41];
if(data106 && typeof data106 == "object" && !Array.isArray(data106)){
for(const key42 in data106){
if(!(((key42 === "params") || (key42 === "doc")) || (key42 === "returns"))){
vErrors = fail(vErrors, instancePath+"/signals/" + key41.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/signals/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key42}, "must NOT have additional properties");
errors++;
}
}
if(data106.params !== undefined){
if(!(validate30(data106.params, {instancePath:instancePath+"/signals/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",parentData:data106,parentDataProperty:"params",rootData}))){
vErrors = vErrors === null ? validate30.errors : vErrors.concat(validate30.errors);
errors = vErrors.length;
}
}
if(data106.doc !== undefined){
if(typeof data106.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/signals/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/signals/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data106.returns !== undefined){
if(!(validate30(data106.returns, {instancePath:instancePath+"/signals/" + key41.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",parentData:data106,parentDataProperty:"returns",rootData}))){
vErrors = vErrors === null ? validate30.errors : vErrors.concat(validate30.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/signals/" + key41.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/signals/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/signals", "#/properties/signals/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.reactions !== undefined){
let data110 = data.reactions;
if(Array.isArray(data110)){
const len10 = data110.length;
for(let i14=0; i14<len10; i14++){
let data111 = data110[i14];
if(data111 && typeof data111 == "object" && !Array.isArray(data111)){
if(data111.on === undefined){
vErrors = fail(vErrors, instancePath+"/reactions/" + i14, "#/properties/reactions/items/required", "required", {missingProperty: "on"}, "must have required property '"+"on"+"'");
errors++;
}
if(data111.do === undefined){
vErrors = fail(vErrors, instancePath+"/reactions/" + i14, "#/properties/reactions/items/required", "required", {missingProperty: "do"}, "must have required property '"+"do"+"'");
errors++;
}
for(const key43 in data111){
if(!((((key43 === "on") || (key43 === "when")) || (key43 === "do")) || (key43 === "doc"))){
vErrors = fail(vErrors, instancePath+"/reactions/" + i14, "#/properties/reactions/items/additionalProperties", "additionalProperties", {additionalProperty: key43}, "must NOT have additional properties");
errors++;
}
}
if(data111.on !== undefined){
let data112 = data111.on;
if(typeof data112 === "string"){
if(!pattern20.test(data112)){
vErrors = fail(vErrors, instancePath+"/reactions/" + i14+"/on", "#/properties/reactions/items/properties/on/pattern", "pattern", {pattern: namePattern1}, "must match pattern \""+namePattern1+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/reactions/" + i14+"/on", "#/properties/reactions/items/properties/on/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data111.when !== undefined){
if(!(validate25(data111.when, {instancePath:instancePath+"/reactions/" + i14+"/when",parentData:data111,parentDataProperty:"when",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data111.do !== undefined){
let data114 = data111.do;
if(Array.isArray(data114)){
const len11 = data114.length;
for(let i15=0; i15<len11; i15++){
if(!(validate48(data114[i15], {instancePath:instancePath+"/reactions/" + i14+"/do/" + i15,parentData:data114,parentDataProperty:i15,rootData}))){
vErrors = vErrors === null ? validate48.errors : vErrors.concat(validate48.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/reactions/" + i14+"/do", "#/properties/reactions/items/properties/do/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data111.doc !== undefined){
if(typeof data111.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/reactions/" + i14+"/doc", "#/properties/reactions/items/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/reactions/" + i14, "#/properties/reactions/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/reactions", "#/properties/reactions/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.procedures !== undefined){
let data117 = data.procedures;
if(data117 && typeof data117 == "object" && !Array.isArray(data117)){
for(const key44 in data117){
const _errs253 = errors;
if(typeof key44 === "string"){
if(!pattern3.test(key44)){
vErrors = fail(vErrors, instancePath+"/procedures", "#/properties/procedures/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key44);
errors++;
}
}
var valid72 = _errs253 === errors;
if(!valid72){
vErrors = fail(vErrors, instancePath+"/procedures", "#/properties/procedures/propertyNames", "propertyNames", {propertyName: key44}, "property name must be valid");
errors++;
}
}
for(const key45 in data117){
let data118 = data117[key45];
if(data118 && typeof data118 == "object" && !Array.isArray(data118)){
if(data118.do === undefined){
vErrors = fail(vErrors, instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/procedures/additionalProperties/required", "required", {missingProperty: "do"}, "must have required property '"+"do"+"'");
errors++;
}
for(const key46 in data118){
if(!((((key46 === "params") || (key46 === "returns")) || (key46 === "do")) || (key46 === "doc"))){
vErrors = fail(vErrors, instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/procedures/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key46}, "must NOT have additional properties");
errors++;
}
}
if(data118.params !== undefined){
if(!(validate30(data118.params, {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",parentData:data118,parentDataProperty:"params",rootData}))){
vErrors = vErrors === null ? validate30.errors : vErrors.concat(validate30.errors);
errors = vErrors.length;
}
}
if(data118.returns !== undefined){
if(!(validate30(data118.returns, {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",parentData:data118,parentDataProperty:"returns",rootData}))){
vErrors = vErrors === null ? validate30.errors : vErrors.concat(validate30.errors);
errors = vErrors.length;
}
}
if(data118.do !== undefined){
let data121 = data118.do;
if(Array.isArray(data121)){
const len12 = data121.length;
for(let i16=0; i16<len12; i16++){
if(!(validate48(data121[i16], {instancePath:instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/do/" + i16,parentData:data121,parentDataProperty:i16,rootData}))){
vErrors = vErrors === null ? validate48.errors : vErrors.concat(validate48.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/do", "#/properties/procedures/additionalProperties/properties/do/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data118.doc !== undefined){
if(typeof data118.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/procedures/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/procedures/" + key45.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/procedures/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/procedures", "#/properties/procedures/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.intents !== undefined){
let data124 = data.intents;
if(data124 && typeof data124 == "object" && !Array.isArray(data124)){
for(const key47 in data124){
const _errs267 = errors;
if(typeof key47 === "string"){
if(!pattern3.test(key47)){
vErrors = fail(vErrors, instancePath+"/intents", "#/properties/intents/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key47);
errors++;
}
}
var valid77 = _errs267 === errors;
if(!valid77){
vErrors = fail(vErrors, instancePath+"/intents", "#/properties/intents/propertyNames", "propertyNames", {propertyName: key47}, "property name must be valid");
errors++;
}
}
for(const key48 in data124){
let data125 = data124[key48];
if(data125 && typeof data125 == "object" && !Array.isArray(data125)){
if(data125.effects === undefined){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/intents/additionalProperties/required", "required", {missingProperty: "effects"}, "must have required property '"+"effects"+"'");
errors++;
}
if(data125.actor === undefined){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/intents/additionalProperties/required", "required", {missingProperty: "actor"}, "must have required property '"+"actor"+"'");
errors++;
}
for(const key49 in data125){
if(!((((((key49 === "doc") || (key49 === "params")) || (key49 === "gate")) || (key49 === "effects")) || (key49 === "actor")) || (key49 === "returns"))){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/intents/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key49}, "must NOT have additional properties");
errors++;
}
}
if(data125.doc !== undefined){
if(typeof data125.doc !== "string"){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc", "#/properties/intents/additionalProperties/properties/doc/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data125.params !== undefined){
let data127 = data125.params;
if(data127 && typeof data127 == "object" && !Array.isArray(data127)){
for(const key50 in data127){
const _errs276 = errors;
if(typeof key50 === "string"){
if(!pattern3.test(key50)){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params", "#/properties/intents/additionalProperties/properties/params/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key50);
errors++;
}
}
var valid80 = _errs276 === errors;
if(!valid80){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params", "#/properties/intents/additionalProperties/properties/params/propertyNames", "propertyNames", {propertyName: key50}, "property name must be valid");
errors++;
}
}
for(const key51 in data127){
let data128 = data127[key51];
const _errs279 = errors;
let valid82 = false;
const _errs280 = errors;
if(typeof data128 !== "string"){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/0/type", "type", {type: "string"}, "must be string");
errors++;
}
var _valid0 = _errs280 === errors;
valid82 = valid82 || _valid0;
if(!valid82){
const _errs282 = errors;
if(data128 && typeof data128 == "object" && !Array.isArray(data128)){
if(data128.type === undefined){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/required", "required", {missingProperty: "type"}, "must have required property '"+"type"+"'");
errors++;
}
for(const key52 in data128){
if(!((((key52 === "type") || (key52 === "in")) || (key52 === "range")) || (key52 === "contact"))){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/additionalProperties", "additionalProperties", {additionalProperty: key52}, "must NOT have additional properties");
errors++;
}
}
if(data128.type !== undefined){
if(typeof data128.type !== "string"){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/type", "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/type/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data128.in !== undefined){
if(!(validate25(data128.in, {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/in",parentData:data128,parentDataProperty:"in",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data128.range !== undefined){
let data131 = data128.range;
if(data131 && typeof data131 == "object" && !Array.isArray(data131)){
if(data131.min === undefined){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/range", "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required", "required", {missingProperty: "min"}, "must have required property '"+"min"+"'");
errors++;
}
if(data131.max === undefined){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/range", "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required", "required", {missingProperty: "max"}, "must have required property '"+"max"+"'");
errors++;
}
for(const key53 in data131){
if(!(((key53 === "min") || (key53 === "max")) || (key53 === "step"))){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/range", "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/additionalProperties", "additionalProperties", {additionalProperty: key53}, "must NOT have additional properties");
errors++;
}
}
if(data131.min !== undefined){
if(!(validate25(data131.min, {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/min",parentData:data131,parentDataProperty:"min",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data131.max !== undefined){
if(!(validate25(data131.max, {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/max",parentData:data131,parentDataProperty:"max",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
if(data131.step !== undefined){
if(!(validate25(data131.step, {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/step",parentData:data131,parentDataProperty:"step",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/range", "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data128.contact !== undefined){
if(!(validate22(data128.contact, {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1")+"/contact",parentData:data128,parentDataProperty:"contact",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/type", "type", {type: "object"}, "must be object");
errors++;
}
var _valid0 = _errs282 === errors;
valid82 = valid82 || _valid0;
}
if(!valid82){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key51.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf", "anyOf", {}, "must match a schema in anyOf");
errors++;
}
else {
errors = _errs279;
if(vErrors !== null){
if(_errs279){
vErrors.length = _errs279;
}
else {
vErrors = null;
}
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/params", "#/properties/intents/additionalProperties/properties/params/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data125.gate !== undefined){
let data136 = data125.gate;
const _errs296 = errors;
let valid85 = false;
const _errs297 = errors;
if(!(validate25(data136, {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",parentData:data125,parentDataProperty:"gate",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
var _valid1 = _errs297 === errors;
valid85 = valid85 || _valid1;
if(!valid85){
const _errs298 = errors;
if(Array.isArray(data136)){
const len13 = data136.length;
for(let i17=0; i17<len13; i17++){
if(!(validate25(data136[i17], {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate/" + i17,parentData:data136,parentDataProperty:i17,rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate", "#/properties/intents/additionalProperties/properties/gate/anyOf/1/type", "type", {type: "array"}, "must be array");
errors++;
}
var _valid1 = _errs298 === errors;
valid85 = valid85 || _valid1;
}
if(!valid85){
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate", "#/properties/intents/additionalProperties/properties/gate/anyOf", "anyOf", {}, "must match a schema in anyOf");
errors++;
}
else {
errors = _errs296;
if(vErrors !== null){
if(_errs296){
vErrors.length = _errs296;
}
else {
vErrors = null;
}
}
}
}
if(data125.effects !== undefined){
let data138 = data125.effects;
if(Array.isArray(data138)){
const len14 = data138.length;
for(let i18=0; i18<len14; i18++){
if(!(validate48(data138[i18], {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects/" + i18,parentData:data138,parentDataProperty:i18,rootData}))){
vErrors = vErrors === null ? validate48.errors : vErrors.concat(validate48.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects", "#/properties/intents/additionalProperties/properties/effects/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data125.actor !== undefined){
if(!(validate22(data125.actor, {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/actor",parentData:data125,parentDataProperty:"actor",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data125.returns !== undefined){
if(!(validate30(data125.returns, {instancePath:instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",parentData:data125,parentDataProperty:"returns",rootData}))){
vErrors = vErrors === null ? validate30.errors : vErrors.concat(validate30.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/intents/" + key48.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/intents/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/intents", "#/properties/intents/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.menus !== undefined){
let data142 = data.menus;
if(data142 && typeof data142 == "object" && !Array.isArray(data142)){
for(const key54 in data142){
const _errs308 = errors;
if(typeof key54 === "string"){
if(!pattern3.test(key54)){
vErrors = fail(vErrors, instancePath+"/menus", "#/properties/menus/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key54);
errors++;
}
}
var valid90 = _errs308 === errors;
if(!valid90){
vErrors = fail(vErrors, instancePath+"/menus", "#/properties/menus/propertyNames", "propertyNames", {propertyName: key54}, "property name must be valid");
errors++;
}
}
for(const key55 in data142){
let data143 = data142[key55];
if(Array.isArray(data143)){
const len15 = data143.length;
for(let i19=0; i19<len15; i19++){
if(!(validate22(data143[i19], {instancePath:instancePath+"/menus/" + key55.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i19,parentData:data143,parentDataProperty:i19,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
let i20 = data143.length;
let j4;
if(i20 > 1){
outer2:
for(;i20--;){
for(j4 = i20; j4--;){
if(func0(data143[i20], data143[j4])){
vErrors = fail(vErrors, instancePath+"/menus/" + key55.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/menus/additionalProperties/uniqueItems", "uniqueItems", {i: i20, j: j4}, "must NOT have duplicate items (items ## "+j4+" and "+i20+" are identical)");
errors++;
break outer2;
}
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/menus/" + key55.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/menus/additionalProperties/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/menus", "#/properties/menus/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.flow !== undefined){
let data145 = data.flow;
if(Array.isArray(data145)){
const len16 = data145.length;
for(let i21=0; i21<len16; i21++){
if(!(validate48(data145[i21], {instancePath:instancePath+"/flow/" + i21,parentData:data145,parentDataProperty:i21,rootData}))){
vErrors = vErrors === null ? validate48.errors : vErrors.concat(validate48.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/flow", "#/properties/flow/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.reports !== undefined){
let data147 = data.reports;
if(data147 && typeof data147 == "object" && !Array.isArray(data147)){
for(const key56 in data147){
const _errs318 = errors;
if(typeof key56 === "string"){
if(!pattern3.test(key56)){
vErrors = fail(vErrors, instancePath+"/reports", "#/properties/reports/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key56);
errors++;
}
}
var valid97 = _errs318 === errors;
if(!valid97){
vErrors = fail(vErrors, instancePath+"/reports", "#/properties/reports/propertyNames", "propertyNames", {propertyName: key56}, "property name must be valid");
errors++;
}
}
for(const key57 in data147){
let data148 = data147[key57];
if(data148 && typeof data148 == "object" && !Array.isArray(data148)){
if(data148.fields === undefined){
vErrors = fail(vErrors, instancePath+"/reports/" + key57.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/reports/additionalProperties/required", "required", {missingProperty: "fields"}, "must have required property '"+"fields"+"'");
errors++;
}
for(const key58 in data148){
if(!(((key58 === "fields") || (key58 === "subject")) || (key58 === "recall"))){
vErrors = fail(vErrors, instancePath+"/reports/" + key57.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/reports/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key58}, "must NOT have additional properties");
errors++;
}
}
if(data148.fields !== undefined){
if(!(validate30(data148.fields, {instancePath:instancePath+"/reports/" + key57.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",parentData:data148,parentDataProperty:"fields",rootData}))){
vErrors = vErrors === null ? validate30.errors : vErrors.concat(validate30.errors);
errors = vErrors.length;
}
}
if(data148.subject !== undefined){
if(!(validate22(data148.subject, {instancePath:instancePath+"/reports/" + key57.replace(/~/g, "~0").replace(/\//g, "~1")+"/subject",parentData:data148,parentDataProperty:"subject",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data148.recall !== undefined){
if(false !== data148.recall){
vErrors = fail(vErrors, instancePath+"/reports/" + key57.replace(/~/g, "~0").replace(/\//g, "~1")+"/recall", "#/properties/reports/additionalProperties/properties/recall/const", "const", {allowedValue: false}, "must be equal to constant");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/reports/" + key57.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/reports/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/reports", "#/properties/reports/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate21.errors = vErrors;
return errors === 0;
}
