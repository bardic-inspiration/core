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

"use strict";
export const ruleset = validate10;
const schema11 = {"$defs":{"effect":{"oneOf":[{"type":"object","additionalProperties":false,"properties":{"let":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["let"]},{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"n":{"type":["string","number","boolean"]},"d":{"type":["string","number","boolean"]}},"required":["as","d"]}},"required":["roll"]},{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"type":["string","number","boolean"]}}},"required":["set"]},{"type":"object","additionalProperties":false,"properties":{"at":{"type":["string","number","boolean"]},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["at","set"]},{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["kind"]}},"required":["create"]},{"type":"object","additionalProperties":false,"properties":{"destroy":{"type":["string","number","boolean"]}},"required":["destroy"]},{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["link"]},{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["unlink"]},{"type":"object","additionalProperties":false,"properties":{"if":{"type":["string","number","boolean"]},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]},{"type":"object","additionalProperties":false,"properties":{"each":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"in":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]},{"type":"object","additionalProperties":false,"properties":{"while":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]},{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"offer":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["agent","offer"]}},"required":["prompt"]},{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]},{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["emit"]},{"type":"object","additionalProperties":false,"properties":{"call":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}}},"required":["call"]},{"type":"object","additionalProperties":false,"properties":{"checkpoint":{"anyOf":[{"type":"string","minLength":1},{"const":true}]}},"required":["checkpoint"]}]}},"type":"object","additionalProperties":false,"properties":{"format":{"const":3},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"open":{"type":"array","items":{"type":"string"}},"uses":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"pattern":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"with":{"type":"object"}},"required":["pattern"]}},"seats":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"minItems":1,"uniqueItems":true},"enums":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"array","items":{"type":"string","pattern":"^[A-Za-z0-9_./-]+$"},"minItems":1,"uniqueItems":true}},"tables":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{}},"space":{"type":"object","additionalProperties":false,"properties":{"grid":{"enum":["square","none"]},"adjacency":{"enum":[4,8]},"corners":{"enum":["open","closed"]},"unit":{"type":"integer","minimum":1},"increment":{"type":"integer","minimum":1},"vertical":{"type":"boolean"},"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"layers":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"mutable":{"type":"boolean"},"doc":{"type":"string"}},"required":["type","default"]}},"blocksMove":{"type":["string","number","boolean"]},"blocksSight":{"type":["string","number","boolean"]},"size":{"type":"object","additionalProperties":false,"properties":{"min":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":2},"max":{"type":"array","items":{"type":"integer","minimum":1},"minItems":2,"maxItems":2}},"required":[]},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"type":["string","number","boolean"]},"message":{"type":"string"}},"required":["that","message"]}},"places":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"uniqueItems":true},"map":{"type":"object","additionalProperties":false,"properties":{"standard":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"only":{"type":"boolean"}},"required":["standard"]}},"required":["grid"]},"globals":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"anyOf":[{"type":"string"},{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"anyOf":[{"type":["string","number","boolean"]},{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}]},"doc":{"type":"string"}},"required":["type"]}]}},"kinds":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"agent":{"type":"object","additionalProperties":false,"properties":{"seat":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"archetype":{"type":["string","number","boolean"]}},"required":["seat"]},"visible":{"anyOf":[{"type":["string","number","boolean"]},{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}]},"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"anyOf":[{"type":"string"},{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"default":{},"init":{"type":["string","number","boolean"]},"visible":{"anyOf":[{"type":["string","number","boolean"]},{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}]},"doc":{"type":"string"}},"required":["type"]}]}},"derived":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"value":{"type":["string","number","boolean"]},"each":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"doc":{"type":"string"}},"required":["type","value"]}},"checks":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"that":{"type":["string","number","boolean"]},"message":{"type":"string"}},"required":["that","message"]}}},"required":[]}},"relations":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"from":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"to":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"inverse":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"doc":{"type":"string"}},"required":["from","to"]}},"signals":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}},"doc":{"type":"string"}},"required":[]}},"reactions":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"on":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"when":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["on","do"]}},"procedures":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}},"returns":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string"}},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}},"doc":{"type":"string"}},"required":["do"]}},"intents":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"anyOf":[{"type":"string"},{"type":"object","additionalProperties":false,"properties":{"type":{"type":"string"},"in":{"type":["string","number","boolean"]},"range":{"type":"object","additionalProperties":false,"properties":{"min":{"type":["string","number","boolean"]},"max":{"type":["string","number","boolean"]},"step":{"type":["string","number","boolean"]}},"required":["min","max"]}},"required":["type"]}]}},"gate":{"anyOf":[{"type":["string","number","boolean"]},{"type":"array","items":{"type":["string","number","boolean"]}}]},"effects":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["effects"]}},"menus":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"uniqueItems":true}},"flow":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["format","ruleset"]};
const func2 = Object.prototype.hasOwnProperty;
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern2 = new RegExp("^[a-z][A-Za-z0-9_]*$", "u");
const pattern5 = new RegExp("^[A-Za-z0-9_./-]+$", "u");
const pattern23 = new RegExp("^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$", "u");
const schema12 = {"oneOf":[{"type":"object","additionalProperties":false,"properties":{"let":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["let"]},{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"n":{"type":["string","number","boolean"]},"d":{"type":["string","number","boolean"]}},"required":["as","d"]}},"required":["roll"]},{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"type":["string","number","boolean"]}}},"required":["set"]},{"type":"object","additionalProperties":false,"properties":{"at":{"type":["string","number","boolean"]},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["at","set"]},{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["kind"]}},"required":["create"]},{"type":"object","additionalProperties":false,"properties":{"destroy":{"type":["string","number","boolean"]}},"required":["destroy"]},{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["link"]},{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["unlink"]},{"type":"object","additionalProperties":false,"properties":{"if":{"type":["string","number","boolean"]},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]},{"type":"object","additionalProperties":false,"properties":{"each":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"in":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]},{"type":"object","additionalProperties":false,"properties":{"while":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]},{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"offer":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["agent","offer"]}},"required":["prompt"]},{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]},{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["emit"]},{"type":"object","additionalProperties":false,"properties":{"call":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}}},"required":["call"]},{"type":"object","additionalProperties":false,"properties":{"checkpoint":{"anyOf":[{"type":"string","minLength":1},{"const":true}]}},"required":["checkpoint"]}]};
const wrapper0 = {validate: validate11};
const func4 = ucs2length;

function validate11(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
const _errs0 = errors;
let valid0 = false;
let passing0 = null;
const _errs1 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.let === undefined){
const err0 = {instancePath,schemaPath:"#/oneOf/0/required",keyword:"required",params:{missingProperty: "let"},message:"must have required property '"+"let"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
for(const key0 in data){
if(!(key0 === "let")){
const err1 = {instancePath,schemaPath:"#/oneOf/0/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
}
if(data.let !== undefined){
let data0 = data.let;
if(data0 && typeof data0 == "object" && !Array.isArray(data0)){
for(const key1 in data0){
const _errs6 = errors;
if(typeof key1 === "string"){
if(!pattern2.test(key1)){
const err2 = {instancePath:instancePath+"/let",schemaPath:"#/oneOf/0/properties/let/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key1};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
}
var valid2 = _errs6 === errors;
if(!valid2){
const err3 = {instancePath:instancePath+"/let",schemaPath:"#/oneOf/0/properties/let/propertyNames",keyword:"propertyNames",params:{propertyName: key1},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
for(const key2 in data0){
let data1 = data0[key2];
if(((typeof data1 !== "string") && (!(typeof data1 == "number"))) && (typeof data1 !== "boolean")){
const err4 = {instancePath:instancePath+"/let/" + key2.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/oneOf/0/properties/let/additionalProperties/type",keyword:"type",params:{type: schema12.oneOf[0].properties.let.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
}
else {
const err5 = {instancePath:instancePath+"/let",schemaPath:"#/oneOf/0/properties/let/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
}
else {
const err6 = {instancePath,schemaPath:"#/oneOf/0/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
var _valid0 = _errs1 === errors;
if(_valid0){
valid0 = true;
passing0 = 0;
}
const _errs10 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.roll === undefined){
const err7 = {instancePath,schemaPath:"#/oneOf/1/required",keyword:"required",params:{missingProperty: "roll"},message:"must have required property '"+"roll"+"'"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
for(const key3 in data){
if(!(key3 === "roll")){
const err8 = {instancePath,schemaPath:"#/oneOf/1/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key3},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
if(data.roll !== undefined){
let data2 = data.roll;
if(data2 && typeof data2 == "object" && !Array.isArray(data2)){
if(data2.as === undefined){
const err9 = {instancePath:instancePath+"/roll",schemaPath:"#/oneOf/1/properties/roll/required",keyword:"required",params:{missingProperty: "as"},message:"must have required property '"+"as"+"'"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
if(data2.d === undefined){
const err10 = {instancePath:instancePath+"/roll",schemaPath:"#/oneOf/1/properties/roll/required",keyword:"required",params:{missingProperty: "d"},message:"must have required property '"+"d"+"'"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
for(const key4 in data2){
if(!(((key4 === "as") || (key4 === "n")) || (key4 === "d"))){
const err11 = {instancePath:instancePath+"/roll",schemaPath:"#/oneOf/1/properties/roll/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key4},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
if(data2.as !== undefined){
let data3 = data2.as;
if(typeof data3 === "string"){
if(!pattern2.test(data3)){
const err12 = {instancePath:instancePath+"/roll/as",schemaPath:"#/oneOf/1/properties/roll/properties/as/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
else {
const err13 = {instancePath:instancePath+"/roll/as",schemaPath:"#/oneOf/1/properties/roll/properties/as/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data2.n !== undefined){
let data4 = data2.n;
if(((typeof data4 !== "string") && (!(typeof data4 == "number"))) && (typeof data4 !== "boolean")){
const err14 = {instancePath:instancePath+"/roll/n",schemaPath:"#/oneOf/1/properties/roll/properties/n/type",keyword:"type",params:{type: schema12.oneOf[1].properties.roll.properties.n.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data2.d !== undefined){
let data5 = data2.d;
if(((typeof data5 !== "string") && (!(typeof data5 == "number"))) && (typeof data5 !== "boolean")){
const err15 = {instancePath:instancePath+"/roll/d",schemaPath:"#/oneOf/1/properties/roll/properties/d/type",keyword:"type",params:{type: schema12.oneOf[1].properties.roll.properties.d.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
}
else {
const err16 = {instancePath:instancePath+"/roll",schemaPath:"#/oneOf/1/properties/roll/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err17 = {instancePath,schemaPath:"#/oneOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
var _valid0 = _errs10 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 1];
}
else {
if(_valid0){
valid0 = true;
passing0 = 1;
}
const _errs22 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.set === undefined){
const err18 = {instancePath,schemaPath:"#/oneOf/2/required",keyword:"required",params:{missingProperty: "set"},message:"must have required property '"+"set"+"'"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
for(const key5 in data){
if(!(key5 === "set")){
const err19 = {instancePath,schemaPath:"#/oneOf/2/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
if(data.set !== undefined){
let data6 = data.set;
if(data6 && typeof data6 == "object" && !Array.isArray(data6)){
if(Object.keys(data6).length < 1){
const err20 = {instancePath:instancePath+"/set",schemaPath:"#/oneOf/2/properties/set/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
for(const key6 in data6){
let data7 = data6[key6];
if(((typeof data7 !== "string") && (!(typeof data7 == "number"))) && (typeof data7 !== "boolean")){
const err21 = {instancePath:instancePath+"/set/" + key6.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/oneOf/2/properties/set/additionalProperties/type",keyword:"type",params:{type: schema12.oneOf[2].properties.set.additionalProperties.type},message:"must be string,number,boolean"};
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
const err22 = {instancePath:instancePath+"/set",schemaPath:"#/oneOf/2/properties/set/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err23 = {instancePath,schemaPath:"#/oneOf/2/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
var _valid0 = _errs22 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 2];
}
else {
if(_valid0){
valid0 = true;
passing0 = 2;
}
const _errs30 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.at === undefined){
const err24 = {instancePath,schemaPath:"#/oneOf/3/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
if(data.set === undefined){
const err25 = {instancePath,schemaPath:"#/oneOf/3/required",keyword:"required",params:{missingProperty: "set"},message:"must have required property '"+"set"+"'"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
for(const key7 in data){
if(!((key7 === "at") || (key7 === "set"))){
const err26 = {instancePath,schemaPath:"#/oneOf/3/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key7},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.at !== undefined){
let data8 = data.at;
if(((typeof data8 !== "string") && (!(typeof data8 == "number"))) && (typeof data8 !== "boolean")){
const err27 = {instancePath:instancePath+"/at",schemaPath:"#/oneOf/3/properties/at/type",keyword:"type",params:{type: schema12.oneOf[3].properties.at.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
if(data.set !== undefined){
let data9 = data.set;
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
if(Object.keys(data9).length < 1){
const err28 = {instancePath:instancePath+"/set",schemaPath:"#/oneOf/3/properties/set/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
for(const key8 in data9){
const _errs37 = errors;
if(typeof key8 === "string"){
if(!pattern2.test(key8)){
const err29 = {instancePath:instancePath+"/set",schemaPath:"#/oneOf/3/properties/set/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key8};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
var valid9 = _errs37 === errors;
if(!valid9){
const err30 = {instancePath:instancePath+"/set",schemaPath:"#/oneOf/3/properties/set/propertyNames",keyword:"propertyNames",params:{propertyName: key8},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
for(const key9 in data9){
let data10 = data9[key9];
if(((typeof data10 !== "string") && (!(typeof data10 == "number"))) && (typeof data10 !== "boolean")){
const err31 = {instancePath:instancePath+"/set/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/oneOf/3/properties/set/additionalProperties/type",keyword:"type",params:{type: schema12.oneOf[3].properties.set.additionalProperties.type},message:"must be string,number,boolean"};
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
else {
const err32 = {instancePath:instancePath+"/set",schemaPath:"#/oneOf/3/properties/set/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err33 = {instancePath,schemaPath:"#/oneOf/3/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
var _valid0 = _errs30 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 3];
}
else {
if(_valid0){
valid0 = true;
passing0 = 3;
}
const _errs41 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.create === undefined){
const err34 = {instancePath,schemaPath:"#/oneOf/4/required",keyword:"required",params:{missingProperty: "create"},message:"must have required property '"+"create"+"'"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
for(const key10 in data){
if(!(key10 === "create")){
const err35 = {instancePath,schemaPath:"#/oneOf/4/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
if(data.create !== undefined){
let data11 = data.create;
if(data11 && typeof data11 == "object" && !Array.isArray(data11)){
if(data11.kind === undefined){
const err36 = {instancePath:instancePath+"/create",schemaPath:"#/oneOf/4/properties/create/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
for(const key11 in data11){
if(!(((key11 === "kind") || (key11 === "as")) || (key11 === "fields"))){
const err37 = {instancePath:instancePath+"/create",schemaPath:"#/oneOf/4/properties/create/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
if(data11.kind !== undefined){
let data12 = data11.kind;
if(typeof data12 === "string"){
if(!pattern2.test(data12)){
const err38 = {instancePath:instancePath+"/create/kind",schemaPath:"#/oneOf/4/properties/create/properties/kind/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
}
else {
const err39 = {instancePath:instancePath+"/create/kind",schemaPath:"#/oneOf/4/properties/create/properties/kind/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
if(data11.as !== undefined){
let data13 = data11.as;
if(typeof data13 === "string"){
if(!pattern2.test(data13)){
const err40 = {instancePath:instancePath+"/create/as",schemaPath:"#/oneOf/4/properties/create/properties/as/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
else {
const err41 = {instancePath:instancePath+"/create/as",schemaPath:"#/oneOf/4/properties/create/properties/as/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data11.fields !== undefined){
let data14 = data11.fields;
if(data14 && typeof data14 == "object" && !Array.isArray(data14)){
for(const key12 in data14){
const _errs53 = errors;
if(typeof key12 === "string"){
if(!pattern2.test(key12)){
const err42 = {instancePath:instancePath+"/create/fields",schemaPath:"#/oneOf/4/properties/create/properties/fields/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key12};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
var valid13 = _errs53 === errors;
if(!valid13){
const err43 = {instancePath:instancePath+"/create/fields",schemaPath:"#/oneOf/4/properties/create/properties/fields/propertyNames",keyword:"propertyNames",params:{propertyName: key12},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
for(const key13 in data14){
let data15 = data14[key13];
if(((typeof data15 !== "string") && (!(typeof data15 == "number"))) && (typeof data15 !== "boolean")){
const err44 = {instancePath:instancePath+"/create/fields/" + key13.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/oneOf/4/properties/create/properties/fields/additionalProperties/type",keyword:"type",params:{type: schema12.oneOf[4].properties.create.properties.fields.additionalProperties.type},message:"must be string,number,boolean"};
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
const err45 = {instancePath:instancePath+"/create/fields",schemaPath:"#/oneOf/4/properties/create/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err46 = {instancePath:instancePath+"/create",schemaPath:"#/oneOf/4/properties/create/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err47 = {instancePath,schemaPath:"#/oneOf/4/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
var _valid0 = _errs41 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 4];
}
else {
if(_valid0){
valid0 = true;
passing0 = 4;
}
const _errs57 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.destroy === undefined){
const err48 = {instancePath,schemaPath:"#/oneOf/5/required",keyword:"required",params:{missingProperty: "destroy"},message:"must have required property '"+"destroy"+"'"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
for(const key14 in data){
if(!(key14 === "destroy")){
const err49 = {instancePath,schemaPath:"#/oneOf/5/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key14},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
if(data.destroy !== undefined){
let data16 = data.destroy;
if(((typeof data16 !== "string") && (!(typeof data16 == "number"))) && (typeof data16 !== "boolean")){
const err50 = {instancePath:instancePath+"/destroy",schemaPath:"#/oneOf/5/properties/destroy/type",keyword:"type",params:{type: schema12.oneOf[5].properties.destroy.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
}
else {
const err51 = {instancePath,schemaPath:"#/oneOf/5/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
var _valid0 = _errs57 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 5];
}
else {
if(_valid0){
valid0 = true;
passing0 = 5;
}
const _errs62 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.link === undefined){
const err52 = {instancePath,schemaPath:"#/oneOf/6/required",keyword:"required",params:{missingProperty: "link"},message:"must have required property '"+"link"+"'"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
for(const key15 in data){
if(!(key15 === "link")){
const err53 = {instancePath,schemaPath:"#/oneOf/6/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key15},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
if(data.link !== undefined){
let data17 = data.link;
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
if(data17.rel === undefined){
const err54 = {instancePath:instancePath+"/link",schemaPath:"#/oneOf/6/properties/link/required",keyword:"required",params:{missingProperty: "rel"},message:"must have required property '"+"rel"+"'"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
if(data17.from === undefined){
const err55 = {instancePath:instancePath+"/link",schemaPath:"#/oneOf/6/properties/link/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
if(data17.to === undefined){
const err56 = {instancePath:instancePath+"/link",schemaPath:"#/oneOf/6/properties/link/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
for(const key16 in data17){
if(!(((key16 === "rel") || (key16 === "from")) || (key16 === "to"))){
const err57 = {instancePath:instancePath+"/link",schemaPath:"#/oneOf/6/properties/link/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key16},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
if(data17.rel !== undefined){
let data18 = data17.rel;
if(typeof data18 === "string"){
if(!pattern2.test(data18)){
const err58 = {instancePath:instancePath+"/link/rel",schemaPath:"#/oneOf/6/properties/link/properties/rel/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
else {
const err59 = {instancePath:instancePath+"/link/rel",schemaPath:"#/oneOf/6/properties/link/properties/rel/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
if(data17.from !== undefined){
let data19 = data17.from;
if(((typeof data19 !== "string") && (!(typeof data19 == "number"))) && (typeof data19 !== "boolean")){
const err60 = {instancePath:instancePath+"/link/from",schemaPath:"#/oneOf/6/properties/link/properties/from/type",keyword:"type",params:{type: schema12.oneOf[6].properties.link.properties.from.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
}
if(data17.to !== undefined){
let data20 = data17.to;
if(((typeof data20 !== "string") && (!(typeof data20 == "number"))) && (typeof data20 !== "boolean")){
const err61 = {instancePath:instancePath+"/link/to",schemaPath:"#/oneOf/6/properties/link/properties/to/type",keyword:"type",params:{type: schema12.oneOf[6].properties.link.properties.to.type},message:"must be string,number,boolean"};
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
const err62 = {instancePath:instancePath+"/link",schemaPath:"#/oneOf/6/properties/link/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err63 = {instancePath,schemaPath:"#/oneOf/6/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
var _valid0 = _errs62 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 6];
}
else {
if(_valid0){
valid0 = true;
passing0 = 6;
}
const _errs74 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.unlink === undefined){
const err64 = {instancePath,schemaPath:"#/oneOf/7/required",keyword:"required",params:{missingProperty: "unlink"},message:"must have required property '"+"unlink"+"'"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
for(const key17 in data){
if(!(key17 === "unlink")){
const err65 = {instancePath,schemaPath:"#/oneOf/7/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key17},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
}
if(data.unlink !== undefined){
let data21 = data.unlink;
if(data21 && typeof data21 == "object" && !Array.isArray(data21)){
if(data21.rel === undefined){
const err66 = {instancePath:instancePath+"/unlink",schemaPath:"#/oneOf/7/properties/unlink/required",keyword:"required",params:{missingProperty: "rel"},message:"must have required property '"+"rel"+"'"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
if(data21.from === undefined){
const err67 = {instancePath:instancePath+"/unlink",schemaPath:"#/oneOf/7/properties/unlink/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
if(data21.to === undefined){
const err68 = {instancePath:instancePath+"/unlink",schemaPath:"#/oneOf/7/properties/unlink/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
for(const key18 in data21){
if(!(((key18 === "rel") || (key18 === "from")) || (key18 === "to"))){
const err69 = {instancePath:instancePath+"/unlink",schemaPath:"#/oneOf/7/properties/unlink/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key18},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
}
if(data21.rel !== undefined){
let data22 = data21.rel;
if(typeof data22 === "string"){
if(!pattern2.test(data22)){
const err70 = {instancePath:instancePath+"/unlink/rel",schemaPath:"#/oneOf/7/properties/unlink/properties/rel/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
else {
const err71 = {instancePath:instancePath+"/unlink/rel",schemaPath:"#/oneOf/7/properties/unlink/properties/rel/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
}
if(data21.from !== undefined){
let data23 = data21.from;
if(((typeof data23 !== "string") && (!(typeof data23 == "number"))) && (typeof data23 !== "boolean")){
const err72 = {instancePath:instancePath+"/unlink/from",schemaPath:"#/oneOf/7/properties/unlink/properties/from/type",keyword:"type",params:{type: schema12.oneOf[7].properties.unlink.properties.from.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
}
if(data21.to !== undefined){
let data24 = data21.to;
if(((typeof data24 !== "string") && (!(typeof data24 == "number"))) && (typeof data24 !== "boolean")){
const err73 = {instancePath:instancePath+"/unlink/to",schemaPath:"#/oneOf/7/properties/unlink/properties/to/type",keyword:"type",params:{type: schema12.oneOf[7].properties.unlink.properties.to.type},message:"must be string,number,boolean"};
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
const err74 = {instancePath:instancePath+"/unlink",schemaPath:"#/oneOf/7/properties/unlink/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err75 = {instancePath,schemaPath:"#/oneOf/7/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
var _valid0 = _errs74 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 7];
}
else {
if(_valid0){
valid0 = true;
passing0 = 7;
}
const _errs86 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.if === undefined){
const err76 = {instancePath,schemaPath:"#/oneOf/8/required",keyword:"required",params:{missingProperty: "if"},message:"must have required property '"+"if"+"'"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
if(data.then === undefined){
const err77 = {instancePath,schemaPath:"#/oneOf/8/required",keyword:"required",params:{missingProperty: "then"},message:"must have required property '"+"then"+"'"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
for(const key19 in data){
if(!(((key19 === "if") || (key19 === "then")) || (key19 === "else"))){
const err78 = {instancePath,schemaPath:"#/oneOf/8/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key19},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
}
if(data.if !== undefined){
let data25 = data.if;
if(((typeof data25 !== "string") && (!(typeof data25 == "number"))) && (typeof data25 !== "boolean")){
const err79 = {instancePath:instancePath+"/if",schemaPath:"#/oneOf/8/properties/if/type",keyword:"type",params:{type: schema12.oneOf[8].properties.if.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
}
if(data.then !== undefined){
let data26 = data.then;
if(Array.isArray(data26)){
const len0 = data26.length;
for(let i0=0; i0<len0; i0++){
if(!(wrapper0.validate(data26[i0], {instancePath:instancePath+"/then/" + i0,parentData:data26,parentDataProperty:i0,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err80 = {instancePath:instancePath+"/then",schemaPath:"#/oneOf/8/properties/then/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
if(data.else !== undefined){
let data28 = data.else;
if(Array.isArray(data28)){
const len1 = data28.length;
for(let i1=0; i1<len1; i1++){
if(!(wrapper0.validate(data28[i1], {instancePath:instancePath+"/else/" + i1,parentData:data28,parentDataProperty:i1,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err81 = {instancePath:instancePath+"/else",schemaPath:"#/oneOf/8/properties/else/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
}
}
else {
const err82 = {instancePath,schemaPath:"#/oneOf/8/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
var _valid0 = _errs86 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 8];
}
else {
if(_valid0){
valid0 = true;
passing0 = 8;
}
const _errs97 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.each === undefined){
const err83 = {instancePath,schemaPath:"#/oneOf/9/required",keyword:"required",params:{missingProperty: "each"},message:"must have required property '"+"each"+"'"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
if(data.in === undefined){
const err84 = {instancePath,schemaPath:"#/oneOf/9/required",keyword:"required",params:{missingProperty: "in"},message:"must have required property '"+"in"+"'"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
if(data.do === undefined){
const err85 = {instancePath,schemaPath:"#/oneOf/9/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
for(const key20 in data){
if(!(((key20 === "each") || (key20 === "in")) || (key20 === "do"))){
const err86 = {instancePath,schemaPath:"#/oneOf/9/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key20},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
if(data.each !== undefined){
let data30 = data.each;
if(typeof data30 === "string"){
if(!pattern2.test(data30)){
const err87 = {instancePath:instancePath+"/each",schemaPath:"#/oneOf/9/properties/each/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
}
else {
const err88 = {instancePath:instancePath+"/each",schemaPath:"#/oneOf/9/properties/each/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
}
if(data.in !== undefined){
let data31 = data.in;
if(((typeof data31 !== "string") && (!(typeof data31 == "number"))) && (typeof data31 !== "boolean")){
const err89 = {instancePath:instancePath+"/in",schemaPath:"#/oneOf/9/properties/in/type",keyword:"type",params:{type: schema12.oneOf[9].properties.in.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
}
if(data.do !== undefined){
let data32 = data.do;
if(Array.isArray(data32)){
const len2 = data32.length;
for(let i2=0; i2<len2; i2++){
if(!(wrapper0.validate(data32[i2], {instancePath:instancePath+"/do/" + i2,parentData:data32,parentDataProperty:i2,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err90 = {instancePath:instancePath+"/do",schemaPath:"#/oneOf/9/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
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
else {
const err91 = {instancePath,schemaPath:"#/oneOf/9/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
var _valid0 = _errs97 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 9];
}
else {
if(_valid0){
valid0 = true;
passing0 = 9;
}
const _errs107 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.while === undefined){
const err92 = {instancePath,schemaPath:"#/oneOf/10/required",keyword:"required",params:{missingProperty: "while"},message:"must have required property '"+"while"+"'"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
if(data.do === undefined){
const err93 = {instancePath,schemaPath:"#/oneOf/10/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
for(const key21 in data){
if(!((key21 === "while") || (key21 === "do"))){
const err94 = {instancePath,schemaPath:"#/oneOf/10/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key21},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
}
if(data.while !== undefined){
let data34 = data.while;
if(((typeof data34 !== "string") && (!(typeof data34 == "number"))) && (typeof data34 !== "boolean")){
const err95 = {instancePath:instancePath+"/while",schemaPath:"#/oneOf/10/properties/while/type",keyword:"type",params:{type: schema12.oneOf[10].properties.while.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
}
if(data.do !== undefined){
let data35 = data.do;
if(Array.isArray(data35)){
const len3 = data35.length;
for(let i3=0; i3<len3; i3++){
if(!(wrapper0.validate(data35[i3], {instancePath:instancePath+"/do/" + i3,parentData:data35,parentDataProperty:i3,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err96 = {instancePath:instancePath+"/do",schemaPath:"#/oneOf/10/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
}
}
else {
const err97 = {instancePath,schemaPath:"#/oneOf/10/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
var _valid0 = _errs107 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 10];
}
else {
if(_valid0){
valid0 = true;
passing0 = 10;
}
const _errs115 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.prompt === undefined){
const err98 = {instancePath,schemaPath:"#/oneOf/11/required",keyword:"required",params:{missingProperty: "prompt"},message:"must have required property '"+"prompt"+"'"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
for(const key22 in data){
if(!(key22 === "prompt")){
const err99 = {instancePath,schemaPath:"#/oneOf/11/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key22},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
}
if(data.prompt !== undefined){
let data37 = data.prompt;
if(data37 && typeof data37 == "object" && !Array.isArray(data37)){
if(data37.agent === undefined){
const err100 = {instancePath:instancePath+"/prompt",schemaPath:"#/oneOf/11/properties/prompt/required",keyword:"required",params:{missingProperty: "agent"},message:"must have required property '"+"agent"+"'"};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
if(data37.offer === undefined){
const err101 = {instancePath:instancePath+"/prompt",schemaPath:"#/oneOf/11/properties/prompt/required",keyword:"required",params:{missingProperty: "offer"},message:"must have required property '"+"offer"+"'"};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
for(const key23 in data37){
if(!(((((key23 === "agent") || (key23 === "with")) || (key23 === "offer")) || (key23 === "repeat")) || (key23 === "ifNone"))){
const err102 = {instancePath:instancePath+"/prompt",schemaPath:"#/oneOf/11/properties/prompt/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key23},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
}
if(data37.agent !== undefined){
let data38 = data37.agent;
if(((typeof data38 !== "string") && (!(typeof data38 == "number"))) && (typeof data38 !== "boolean")){
const err103 = {instancePath:instancePath+"/prompt/agent",schemaPath:"#/oneOf/11/properties/prompt/properties/agent/type",keyword:"type",params:{type: schema12.oneOf[11].properties.prompt.properties.agent.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
}
if(data37.with !== undefined){
let data39 = data37.with;
if(data39 && typeof data39 == "object" && !Array.isArray(data39)){
for(const key24 in data39){
const _errs125 = errors;
if(typeof key24 === "string"){
if(!pattern2.test(key24)){
const err104 = {instancePath:instancePath+"/prompt/with",schemaPath:"#/oneOf/11/properties/prompt/properties/with/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key24};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
}
var valid33 = _errs125 === errors;
if(!valid33){
const err105 = {instancePath:instancePath+"/prompt/with",schemaPath:"#/oneOf/11/properties/prompt/properties/with/propertyNames",keyword:"propertyNames",params:{propertyName: key24},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
}
for(const key25 in data39){
let data40 = data39[key25];
if(((typeof data40 !== "string") && (!(typeof data40 == "number"))) && (typeof data40 !== "boolean")){
const err106 = {instancePath:instancePath+"/prompt/with/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/oneOf/11/properties/prompt/properties/with/additionalProperties/type",keyword:"type",params:{type: schema12.oneOf[11].properties.prompt.properties.with.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
}
}
else {
const err107 = {instancePath:instancePath+"/prompt/with",schemaPath:"#/oneOf/11/properties/prompt/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
}
if(data37.offer !== undefined){
let data41 = data37.offer;
if(Array.isArray(data41)){
if(data41.length < 1){
const err108 = {instancePath:instancePath+"/prompt/offer",schemaPath:"#/oneOf/11/properties/prompt/properties/offer/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
const len4 = data41.length;
for(let i4=0; i4<len4; i4++){
let data42 = data41[i4];
if(typeof data42 === "string"){
if(!pattern2.test(data42)){
const err109 = {instancePath:instancePath+"/prompt/offer/" + i4,schemaPath:"#/oneOf/11/properties/prompt/properties/offer/items/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
}
else {
const err110 = {instancePath:instancePath+"/prompt/offer/" + i4,schemaPath:"#/oneOf/11/properties/prompt/properties/offer/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
const err111 = {instancePath:instancePath+"/prompt/offer",schemaPath:"#/oneOf/11/properties/prompt/properties/offer/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
}
if(data37.repeat !== undefined){
if(typeof data37.repeat !== "boolean"){
const err112 = {instancePath:instancePath+"/prompt/repeat",schemaPath:"#/oneOf/11/properties/prompt/properties/repeat/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
}
if(data37.ifNone !== undefined){
let data44 = data37.ifNone;
if(Array.isArray(data44)){
const len5 = data44.length;
for(let i5=0; i5<len5; i5++){
if(!(wrapper0.validate(data44[i5], {instancePath:instancePath+"/prompt/ifNone/" + i5,parentData:data44,parentDataProperty:i5,rootData}))){
vErrors = vErrors === null ? wrapper0.validate.errors : vErrors.concat(wrapper0.validate.errors);
errors = vErrors.length;
}
}
}
else {
const err113 = {instancePath:instancePath+"/prompt/ifNone",schemaPath:"#/oneOf/11/properties/prompt/properties/ifNone/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err113];
}
else {
vErrors.push(err113);
}
errors++;
}
}
}
else {
const err114 = {instancePath:instancePath+"/prompt",schemaPath:"#/oneOf/11/properties/prompt/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
}
}
else {
const err115 = {instancePath,schemaPath:"#/oneOf/11/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
var _valid0 = _errs115 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 11];
}
else {
if(_valid0){
valid0 = true;
passing0 = 11;
}
const _errs138 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.done === undefined){
const err116 = {instancePath,schemaPath:"#/oneOf/12/required",keyword:"required",params:{missingProperty: "done"},message:"must have required property '"+"done"+"'"};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
for(const key26 in data){
if(!(key26 === "done")){
const err117 = {instancePath,schemaPath:"#/oneOf/12/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key26},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err117];
}
else {
vErrors.push(err117);
}
errors++;
}
}
if(data.done !== undefined){
if(true !== data.done){
const err118 = {instancePath:instancePath+"/done",schemaPath:"#/oneOf/12/properties/done/const",keyword:"const",params:{allowedValue: true},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err118];
}
else {
vErrors.push(err118);
}
errors++;
}
}
}
else {
const err119 = {instancePath,schemaPath:"#/oneOf/12/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err119];
}
else {
vErrors.push(err119);
}
errors++;
}
var _valid0 = _errs138 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 12];
}
else {
if(_valid0){
valid0 = true;
passing0 = 12;
}
const _errs142 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.emit === undefined){
const err120 = {instancePath,schemaPath:"#/oneOf/13/required",keyword:"required",params:{missingProperty: "emit"},message:"must have required property '"+"emit"+"'"};
if(vErrors === null){
vErrors = [err120];
}
else {
vErrors.push(err120);
}
errors++;
}
for(const key27 in data){
if(!((key27 === "emit") || (key27 === "with"))){
const err121 = {instancePath,schemaPath:"#/oneOf/13/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key27},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err121];
}
else {
vErrors.push(err121);
}
errors++;
}
}
if(data.emit !== undefined){
let data47 = data.emit;
if(typeof data47 === "string"){
if(!pattern23.test(data47)){
const err122 = {instancePath:instancePath+"/emit",schemaPath:"#/oneOf/13/properties/emit/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"+"\""};
if(vErrors === null){
vErrors = [err122];
}
else {
vErrors.push(err122);
}
errors++;
}
}
else {
const err123 = {instancePath:instancePath+"/emit",schemaPath:"#/oneOf/13/properties/emit/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err123];
}
else {
vErrors.push(err123);
}
errors++;
}
}
if(data.with !== undefined){
let data48 = data.with;
if(data48 && typeof data48 == "object" && !Array.isArray(data48)){
for(const key28 in data48){
const _errs149 = errors;
if(typeof key28 === "string"){
if(!pattern2.test(key28)){
const err124 = {instancePath:instancePath+"/with",schemaPath:"#/oneOf/13/properties/with/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key28};
if(vErrors === null){
vErrors = [err124];
}
else {
vErrors.push(err124);
}
errors++;
}
}
var valid41 = _errs149 === errors;
if(!valid41){
const err125 = {instancePath:instancePath+"/with",schemaPath:"#/oneOf/13/properties/with/propertyNames",keyword:"propertyNames",params:{propertyName: key28},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err125];
}
else {
vErrors.push(err125);
}
errors++;
}
}
for(const key29 in data48){
let data49 = data48[key29];
if(((typeof data49 !== "string") && (!(typeof data49 == "number"))) && (typeof data49 !== "boolean")){
const err126 = {instancePath:instancePath+"/with/" + key29.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/oneOf/13/properties/with/additionalProperties/type",keyword:"type",params:{type: schema12.oneOf[13].properties.with.additionalProperties.type},message:"must be string,number,boolean"};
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
const err127 = {instancePath:instancePath+"/with",schemaPath:"#/oneOf/13/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err127];
}
else {
vErrors.push(err127);
}
errors++;
}
}
}
else {
const err128 = {instancePath,schemaPath:"#/oneOf/13/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err128];
}
else {
vErrors.push(err128);
}
errors++;
}
var _valid0 = _errs142 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 13];
}
else {
if(_valid0){
valid0 = true;
passing0 = 13;
}
const _errs153 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.call === undefined){
const err129 = {instancePath,schemaPath:"#/oneOf/14/required",keyword:"required",params:{missingProperty: "call"},message:"must have required property '"+"call"+"'"};
if(vErrors === null){
vErrors = [err129];
}
else {
vErrors.push(err129);
}
errors++;
}
for(const key30 in data){
if(!(((key30 === "call") || (key30 === "with")) || (key30 === "as"))){
const err130 = {instancePath,schemaPath:"#/oneOf/14/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key30},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err130];
}
else {
vErrors.push(err130);
}
errors++;
}
}
if(data.call !== undefined){
let data50 = data.call;
if(typeof data50 === "string"){
if(!pattern2.test(data50)){
const err131 = {instancePath:instancePath+"/call",schemaPath:"#/oneOf/14/properties/call/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err131];
}
else {
vErrors.push(err131);
}
errors++;
}
}
else {
const err132 = {instancePath:instancePath+"/call",schemaPath:"#/oneOf/14/properties/call/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err132];
}
else {
vErrors.push(err132);
}
errors++;
}
}
if(data.with !== undefined){
let data51 = data.with;
if(data51 && typeof data51 == "object" && !Array.isArray(data51)){
for(const key31 in data51){
const _errs160 = errors;
if(typeof key31 === "string"){
if(!pattern2.test(key31)){
const err133 = {instancePath:instancePath+"/with",schemaPath:"#/oneOf/14/properties/with/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key31};
if(vErrors === null){
vErrors = [err133];
}
else {
vErrors.push(err133);
}
errors++;
}
}
var valid44 = _errs160 === errors;
if(!valid44){
const err134 = {instancePath:instancePath+"/with",schemaPath:"#/oneOf/14/properties/with/propertyNames",keyword:"propertyNames",params:{propertyName: key31},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err134];
}
else {
vErrors.push(err134);
}
errors++;
}
}
for(const key32 in data51){
let data52 = data51[key32];
if(((typeof data52 !== "string") && (!(typeof data52 == "number"))) && (typeof data52 !== "boolean")){
const err135 = {instancePath:instancePath+"/with/" + key32.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/oneOf/14/properties/with/additionalProperties/type",keyword:"type",params:{type: schema12.oneOf[14].properties.with.additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err135];
}
else {
vErrors.push(err135);
}
errors++;
}
}
}
else {
const err136 = {instancePath:instancePath+"/with",schemaPath:"#/oneOf/14/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err136];
}
else {
vErrors.push(err136);
}
errors++;
}
}
if(data.as !== undefined){
let data53 = data.as;
if(data53 && typeof data53 == "object" && !Array.isArray(data53)){
for(const key33 in data53){
const _errs166 = errors;
if(typeof key33 === "string"){
if(!pattern2.test(key33)){
const err137 = {instancePath:instancePath+"/as",schemaPath:"#/oneOf/14/properties/as/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key33};
if(vErrors === null){
vErrors = [err137];
}
else {
vErrors.push(err137);
}
errors++;
}
}
var valid46 = _errs166 === errors;
if(!valid46){
const err138 = {instancePath:instancePath+"/as",schemaPath:"#/oneOf/14/properties/as/propertyNames",keyword:"propertyNames",params:{propertyName: key33},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err138];
}
else {
vErrors.push(err138);
}
errors++;
}
}
for(const key34 in data53){
let data54 = data53[key34];
if(typeof data54 === "string"){
if(!pattern2.test(data54)){
const err139 = {instancePath:instancePath+"/as/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/oneOf/14/properties/as/additionalProperties/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err139];
}
else {
vErrors.push(err139);
}
errors++;
}
}
else {
const err140 = {instancePath:instancePath+"/as/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/oneOf/14/properties/as/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err140];
}
else {
vErrors.push(err140);
}
errors++;
}
}
}
else {
const err141 = {instancePath:instancePath+"/as",schemaPath:"#/oneOf/14/properties/as/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err142 = {instancePath,schemaPath:"#/oneOf/14/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err142];
}
else {
vErrors.push(err142);
}
errors++;
}
var _valid0 = _errs153 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 14];
}
else {
if(_valid0){
valid0 = true;
passing0 = 14;
}
const _errs170 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.checkpoint === undefined){
const err143 = {instancePath,schemaPath:"#/oneOf/15/required",keyword:"required",params:{missingProperty: "checkpoint"},message:"must have required property '"+"checkpoint"+"'"};
if(vErrors === null){
vErrors = [err143];
}
else {
vErrors.push(err143);
}
errors++;
}
for(const key35 in data){
if(!(key35 === "checkpoint")){
const err144 = {instancePath,schemaPath:"#/oneOf/15/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key35},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err144];
}
else {
vErrors.push(err144);
}
errors++;
}
}
if(data.checkpoint !== undefined){
let data55 = data.checkpoint;
const _errs174 = errors;
let valid49 = false;
const _errs175 = errors;
if(typeof data55 === "string"){
if(func4(data55) < 1){
const err145 = {instancePath:instancePath+"/checkpoint",schemaPath:"#/oneOf/15/properties/checkpoint/anyOf/0/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err145];
}
else {
vErrors.push(err145);
}
errors++;
}
}
else {
const err146 = {instancePath:instancePath+"/checkpoint",schemaPath:"#/oneOf/15/properties/checkpoint/anyOf/0/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err146];
}
else {
vErrors.push(err146);
}
errors++;
}
var _valid1 = _errs175 === errors;
valid49 = valid49 || _valid1;
if(!valid49){
const _errs177 = errors;
if(true !== data55){
const err147 = {instancePath:instancePath+"/checkpoint",schemaPath:"#/oneOf/15/properties/checkpoint/anyOf/1/const",keyword:"const",params:{allowedValue: true},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err147];
}
else {
vErrors.push(err147);
}
errors++;
}
var _valid1 = _errs177 === errors;
valid49 = valid49 || _valid1;
}
if(!valid49){
const err148 = {instancePath:instancePath+"/checkpoint",schemaPath:"#/oneOf/15/properties/checkpoint/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err148];
}
else {
vErrors.push(err148);
}
errors++;
}
else {
errors = _errs174;
if(vErrors !== null){
if(_errs174){
vErrors.length = _errs174;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err149 = {instancePath,schemaPath:"#/oneOf/15/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err149];
}
else {
vErrors.push(err149);
}
errors++;
}
var _valid0 = _errs170 === errors;
if(_valid0 && valid0){
valid0 = false;
passing0 = [passing0, 15];
}
else {
if(_valid0){
valid0 = true;
passing0 = 15;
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
const err150 = {instancePath,schemaPath:"#/oneOf",keyword:"oneOf",params:{passingSchemas: passing0},message:"must match exactly one schema in oneOf"};
if(vErrors === null){
vErrors = [err150];
}
else {
vErrors.push(err150);
}
errors++;
}
else {
errors = _errs0;
if(vErrors !== null){
if(_errs0){
vErrors.length = _errs0;
}
else {
vErrors = null;
}
}
}
validate11.errors = vErrors;
return errors === 0;
}


function validate10(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(!(func2.call(schema11.properties, key0))){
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
if(3 !== data.format){
const err3 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 3},message:"must be equal to constant"};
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
let data9 = data8.pattern;
if(typeof data9 === "string"){
if(!pattern2.test(data9)){
const err17 = {instancePath:instancePath+"/uses/" + i1+"/pattern",schemaPath:"#/properties/uses/items/properties/pattern/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
else {
const err18 = {instancePath:instancePath+"/uses/" + i1+"/pattern",schemaPath:"#/properties/uses/items/properties/pattern/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
if(data8.with !== undefined){
let data10 = data8.with;
if(!(data10 && typeof data10 == "object" && !Array.isArray(data10))){
const err19 = {instancePath:instancePath+"/uses/" + i1+"/with",schemaPath:"#/properties/uses/items/properties/with/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err20 = {instancePath:instancePath+"/uses/" + i1,schemaPath:"#/properties/uses/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
}
else {
const err21 = {instancePath:instancePath+"/uses",schemaPath:"#/properties/uses/type",keyword:"type",params:{type: "array"},message:"must be array"};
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
let data11 = data.seats;
if(Array.isArray(data11)){
if(data11.length < 1){
const err22 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
const len2 = data11.length;
for(let i2=0; i2<len2; i2++){
let data12 = data11[i2];
if(typeof data12 === "string"){
if(!pattern2.test(data12)){
const err23 = {instancePath:instancePath+"/seats/" + i2,schemaPath:"#/properties/seats/items/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
else {
const err24 = {instancePath:instancePath+"/seats/" + i2,schemaPath:"#/properties/seats/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
let i3 = data11.length;
let j0;
if(i3 > 1){
const indices0 = {};
for(;i3--;){
let item0 = data11[i3];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j0 = indices0[item0];
const err25 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/uniqueItems",keyword:"uniqueItems",params:{i: i3, j: j0},message:"must NOT have duplicate items (items ## "+j0+" and "+i3+" are identical)"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
break;
}
indices0[item0] = i3;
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
let data13 = data.enums;
if(data13 && typeof data13 == "object" && !Array.isArray(data13)){
for(const key3 in data13){
const _errs31 = errors;
if(typeof key3 === "string"){
if(!pattern2.test(key3)){
const err27 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key3};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
var valid10 = _errs31 === errors;
if(!valid10){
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
for(const key4 in data13){
let data14 = data13[key4];
if(Array.isArray(data14)){
if(data14.length < 1){
const err29 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
const len3 = data14.length;
for(let i4=0; i4<len3; i4++){
let data15 = data14[i4];
if(typeof data15 === "string"){
if(!pattern5.test(data15)){
const err30 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i4,schemaPath:"#/properties/enums/additionalProperties/items/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9_./-]+$"},message:"must match pattern \""+"^[A-Za-z0-9_./-]+$"+"\""};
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
const err31 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i4,schemaPath:"#/properties/enums/additionalProperties/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
let i5 = data14.length;
let j1;
if(i5 > 1){
const indices1 = {};
for(;i5--;){
let item1 = data14[i5];
if(typeof item1 !== "string"){
continue;
}
if(typeof indices1[item1] == "number"){
j1 = indices1[item1];
const err32 = {instancePath:instancePath+"/enums/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/enums/additionalProperties/uniqueItems",keyword:"uniqueItems",params:{i: i5, j: j1},message:"must NOT have duplicate items (items ## "+j1+" and "+i5+" are identical)"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
break;
}
indices1[item1] = i5;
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
let data16 = data.tables;
if(data16 && typeof data16 == "object" && !Array.isArray(data16)){
for(const key5 in data16){
const _errs39 = errors;
if(typeof key5 === "string"){
if(!pattern2.test(key5)){
const err35 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key5};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
var valid15 = _errs39 === errors;
if(!valid15){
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
let data17 = data.space;
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
if(data17.grid === undefined){
const err38 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "grid"},message:"must have required property '"+"grid"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
for(const key6 in data17){
if(!(func2.call(schema11.properties.space.properties, key6))){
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
if(data17.grid !== undefined){
let data18 = data17.grid;
if(!((data18 === "square") || (data18 === "none"))){
const err40 = {instancePath:instancePath+"/space/grid",schemaPath:"#/properties/space/properties/grid/enum",keyword:"enum",params:{allowedValues: schema11.properties.space.properties.grid.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data17.adjacency !== undefined){
let data19 = data17.adjacency;
if(!((data19 === 4) || (data19 === 8))){
const err41 = {instancePath:instancePath+"/space/adjacency",schemaPath:"#/properties/space/properties/adjacency/enum",keyword:"enum",params:{allowedValues: schema11.properties.space.properties.adjacency.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data17.corners !== undefined){
let data20 = data17.corners;
if(!((data20 === "open") || (data20 === "closed"))){
const err42 = {instancePath:instancePath+"/space/corners",schemaPath:"#/properties/space/properties/corners/enum",keyword:"enum",params:{allowedValues: schema11.properties.space.properties.corners.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
if(data17.unit !== undefined){
let data21 = data17.unit;
if(!((typeof data21 == "number") && (!(data21 % 1) && !isNaN(data21)))){
const err43 = {instancePath:instancePath+"/space/unit",schemaPath:"#/properties/space/properties/unit/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
if(typeof data21 == "number"){
if(data21 < 1 || isNaN(data21)){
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
if(data17.increment !== undefined){
let data22 = data17.increment;
if(!((typeof data22 == "number") && (!(data22 % 1) && !isNaN(data22)))){
const err45 = {instancePath:instancePath+"/space/increment",schemaPath:"#/properties/space/properties/increment/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
if(typeof data22 == "number"){
if(data22 < 1 || isNaN(data22)){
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
if(data17.vertical !== undefined){
if(typeof data17.vertical !== "boolean"){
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
if(data17.width !== undefined){
let data24 = data17.width;
if(!((typeof data24 == "number") && (!(data24 % 1) && !isNaN(data24)))){
const err48 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
if(typeof data24 == "number"){
if(data24 < 1 || isNaN(data24)){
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
if(data17.height !== undefined){
let data25 = data17.height;
if(!((typeof data25 == "number") && (!(data25 % 1) && !isNaN(data25)))){
const err50 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
if(typeof data25 == "number"){
if(data25 < 1 || isNaN(data25)){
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
if(data17.layers !== undefined){
let data26 = data17.layers;
if(data26 && typeof data26 == "object" && !Array.isArray(data26)){
for(const key7 in data26){
const _errs59 = errors;
if(typeof key7 === "string"){
if(!pattern2.test(key7)){
const err52 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key7};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
var valid17 = _errs59 === errors;
if(!valid17){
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
for(const key8 in data26){
let data27 = data26[key8];
if(data27 && typeof data27 == "object" && !Array.isArray(data27)){
if(data27.type === undefined){
const err54 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
if(data27.default === undefined){
const err55 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/required",keyword:"required",params:{missingProperty: "default"},message:"must have required property '"+"default"+"'"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
for(const key9 in data27){
if(!((((key9 === "type") || (key9 === "default")) || (key9 === "mutable")) || (key9 === "doc"))){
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
if(data27.type !== undefined){
if(typeof data27.type !== "string"){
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
if(data27.mutable !== undefined){
if(typeof data27.mutable !== "boolean"){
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
if(data27.doc !== undefined){
if(typeof data27.doc !== "string"){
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
}
else {
const err60 = {instancePath:instancePath+"/space/layers/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/layers/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err61 = {instancePath:instancePath+"/space/layers",schemaPath:"#/properties/space/properties/layers/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
if(data17.blocksMove !== undefined){
let data31 = data17.blocksMove;
if(((typeof data31 !== "string") && (!(typeof data31 == "number"))) && (typeof data31 !== "boolean")){
const err62 = {instancePath:instancePath+"/space/blocksMove",schemaPath:"#/properties/space/properties/blocksMove/type",keyword:"type",params:{type: schema11.properties.space.properties.blocksMove.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
}
if(data17.blocksSight !== undefined){
let data32 = data17.blocksSight;
if(((typeof data32 !== "string") && (!(typeof data32 == "number"))) && (typeof data32 !== "boolean")){
const err63 = {instancePath:instancePath+"/space/blocksSight",schemaPath:"#/properties/space/properties/blocksSight/type",keyword:"type",params:{type: schema11.properties.space.properties.blocksSight.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
if(data17.size !== undefined){
let data33 = data17.size;
if(data33 && typeof data33 == "object" && !Array.isArray(data33)){
for(const key10 in data33){
if(!((key10 === "min") || (key10 === "max"))){
const err64 = {instancePath:instancePath+"/space/size",schemaPath:"#/properties/space/properties/size/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
}
if(data33.min !== undefined){
let data34 = data33.min;
if(Array.isArray(data34)){
if(data34.length > 2){
const err65 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/maxItems",keyword:"maxItems",params:{limit: 2},message:"must NOT have more than 2 items"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
if(data34.length < 2){
const err66 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
const len4 = data34.length;
for(let i6=0; i6<len4; i6++){
let data35 = data34[i6];
if(!((typeof data35 == "number") && (!(data35 % 1) && !isNaN(data35)))){
const err67 = {instancePath:instancePath+"/space/size/min/" + i6,schemaPath:"#/properties/space/properties/size/properties/min/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
if(typeof data35 == "number"){
if(data35 < 1 || isNaN(data35)){
const err68 = {instancePath:instancePath+"/space/size/min/" + i6,schemaPath:"#/properties/space/properties/size/properties/min/items/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
const err69 = {instancePath:instancePath+"/space/size/min",schemaPath:"#/properties/space/properties/size/properties/min/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
}
if(data33.max !== undefined){
let data36 = data33.max;
if(Array.isArray(data36)){
if(data36.length > 2){
const err70 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/maxItems",keyword:"maxItems",params:{limit: 2},message:"must NOT have more than 2 items"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
if(data36.length < 2){
const err71 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
const len5 = data36.length;
for(let i7=0; i7<len5; i7++){
let data37 = data36[i7];
if(!((typeof data37 == "number") && (!(data37 % 1) && !isNaN(data37)))){
const err72 = {instancePath:instancePath+"/space/size/max/" + i7,schemaPath:"#/properties/space/properties/size/properties/max/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
if(typeof data37 == "number"){
if(data37 < 1 || isNaN(data37)){
const err73 = {instancePath:instancePath+"/space/size/max/" + i7,schemaPath:"#/properties/space/properties/size/properties/max/items/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
}
else {
const err74 = {instancePath:instancePath+"/space/size/max",schemaPath:"#/properties/space/properties/size/properties/max/type",keyword:"type",params:{type: "array"},message:"must be array"};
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
const err75 = {instancePath:instancePath+"/space/size",schemaPath:"#/properties/space/properties/size/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
}
if(data17.checks !== undefined){
let data38 = data17.checks;
if(Array.isArray(data38)){
const len6 = data38.length;
for(let i8=0; i8<len6; i8++){
let data39 = data38[i8];
if(data39 && typeof data39 == "object" && !Array.isArray(data39)){
if(data39.that === undefined){
const err76 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/required",keyword:"required",params:{missingProperty: "that"},message:"must have required property '"+"that"+"'"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
if(data39.message === undefined){
const err77 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/required",keyword:"required",params:{missingProperty: "message"},message:"must have required property '"+"message"+"'"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
for(const key11 in data39){
if(!((key11 === "that") || (key11 === "message"))){
const err78 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
}
if(data39.that !== undefined){
let data40 = data39.that;
if(((typeof data40 !== "string") && (!(typeof data40 == "number"))) && (typeof data40 !== "boolean")){
const err79 = {instancePath:instancePath+"/space/checks/" + i8+"/that",schemaPath:"#/properties/space/properties/checks/items/properties/that/type",keyword:"type",params:{type: schema11.properties.space.properties.checks.items.properties.that.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
}
if(data39.message !== undefined){
if(typeof data39.message !== "string"){
const err80 = {instancePath:instancePath+"/space/checks/" + i8+"/message",schemaPath:"#/properties/space/properties/checks/items/properties/message/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
}
else {
const err81 = {instancePath:instancePath+"/space/checks/" + i8,schemaPath:"#/properties/space/properties/checks/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
}
}
else {
const err82 = {instancePath:instancePath+"/space/checks",schemaPath:"#/properties/space/properties/checks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
}
if(data17.places !== undefined){
let data42 = data17.places;
if(Array.isArray(data42)){
const len7 = data42.length;
for(let i9=0; i9<len7; i9++){
let data43 = data42[i9];
if(typeof data43 === "string"){
if(!pattern2.test(data43)){
const err83 = {instancePath:instancePath+"/space/places/" + i9,schemaPath:"#/properties/space/properties/places/items/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
}
else {
const err84 = {instancePath:instancePath+"/space/places/" + i9,schemaPath:"#/properties/space/properties/places/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
}
let i10 = data42.length;
let j2;
if(i10 > 1){
const indices2 = {};
for(;i10--;){
let item2 = data42[i10];
if(typeof item2 !== "string"){
continue;
}
if(typeof indices2[item2] == "number"){
j2 = indices2[item2];
const err85 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/uniqueItems",keyword:"uniqueItems",params:{i: i10, j: j2},message:"must NOT have duplicate items (items ## "+j2+" and "+i10+" are identical)"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
break;
}
indices2[item2] = i10;
}
}
}
else {
const err86 = {instancePath:instancePath+"/space/places",schemaPath:"#/properties/space/properties/places/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
if(data17.map !== undefined){
let data44 = data17.map;
if(data44 && typeof data44 == "object" && !Array.isArray(data44)){
if(data44.standard === undefined){
const err87 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/required",keyword:"required",params:{missingProperty: "standard"},message:"must have required property '"+"standard"+"'"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
for(const key12 in data44){
if(!((key12 === "standard") || (key12 === "only"))){
const err88 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
}
if(data44.standard !== undefined){
let data45 = data44.standard;
if(typeof data45 === "string"){
if(!pattern0.test(data45)){
const err89 = {instancePath:instancePath+"/space/map/standard",schemaPath:"#/properties/space/properties/map/properties/standard/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
}
else {
const err90 = {instancePath:instancePath+"/space/map/standard",schemaPath:"#/properties/space/properties/map/properties/standard/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err90];
}
else {
vErrors.push(err90);
}
errors++;
}
}
if(data44.only !== undefined){
if(typeof data44.only !== "boolean"){
const err91 = {instancePath:instancePath+"/space/map/only",schemaPath:"#/properties/space/properties/map/properties/only/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
}
}
else {
const err92 = {instancePath:instancePath+"/space/map",schemaPath:"#/properties/space/properties/map/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
}
else {
const err93 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
}
if(data.globals !== undefined){
let data47 = data.globals;
if(data47 && typeof data47 == "object" && !Array.isArray(data47)){
for(const key13 in data47){
const _errs107 = errors;
if(typeof key13 === "string"){
if(!pattern2.test(key13)){
const err94 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key13};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
}
var valid32 = _errs107 === errors;
if(!valid32){
const err95 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/propertyNames",keyword:"propertyNames",params:{propertyName: key13},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
}
for(const key14 in data47){
let data48 = data47[key14];
const _errs110 = errors;
let valid34 = false;
const _errs111 = errors;
if(typeof data48 !== "string"){
const err96 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/anyOf/0/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
var _valid0 = _errs111 === errors;
valid34 = valid34 || _valid0;
if(!valid34){
const _errs113 = errors;
if(data48 && typeof data48 == "object" && !Array.isArray(data48)){
if(data48.type === undefined){
const err97 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/anyOf/1/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
for(const key15 in data48){
if(!(((((key15 === "type") || (key15 === "default")) || (key15 === "init")) || (key15 === "visible")) || (key15 === "doc"))){
const err98 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/anyOf/1/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key15},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
if(data48.type !== undefined){
if(typeof data48.type !== "string"){
const err99 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/globals/additionalProperties/anyOf/1/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
}
if(data48.init !== undefined){
let data50 = data48.init;
if(((typeof data50 !== "string") && (!(typeof data50 == "number"))) && (typeof data50 !== "boolean")){
const err100 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/init",schemaPath:"#/properties/globals/additionalProperties/anyOf/1/properties/init/type",keyword:"type",params:{type: schema11.properties.globals.additionalProperties.anyOf[1].properties.init.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
}
if(data48.visible !== undefined){
let data51 = data48.visible;
const _errs121 = errors;
let valid36 = false;
const _errs122 = errors;
if(((typeof data51 !== "string") && (!(typeof data51 == "number"))) && (typeof data51 !== "boolean")){
const err101 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/anyOf/1/properties/visible/anyOf/0/type",keyword:"type",params:{type: schema11.properties.globals.additionalProperties.anyOf[1].properties.visible.anyOf[0].type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
var _valid1 = _errs122 === errors;
valid36 = valid36 || _valid1;
if(!valid36){
const _errs124 = errors;
if(data51 && typeof data51 == "object" && !Array.isArray(data51)){
for(const key16 in data51){
const _errs126 = errors;
if(typeof key16 === "string"){
if(!pattern2.test(key16)){
const err102 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/anyOf/1/properties/visible/anyOf/1/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key16};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
}
var valid37 = _errs126 === errors;
if(!valid37){
const err103 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/anyOf/1/properties/visible/anyOf/1/propertyNames",keyword:"propertyNames",params:{propertyName: key16},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
}
for(const key17 in data51){
let data52 = data51[key17];
if(((typeof data52 !== "string") && (!(typeof data52 == "number"))) && (typeof data52 !== "boolean")){
const err104 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key17.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/anyOf/1/properties/visible/anyOf/1/additionalProperties/type",keyword:"type",params:{type: schema11.properties.globals.additionalProperties.anyOf[1].properties.visible.anyOf[1].additionalProperties.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
}
}
else {
const err105 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/anyOf/1/properties/visible/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
var _valid1 = _errs124 === errors;
valid36 = valid36 || _valid1;
}
if(!valid36){
const err106 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/globals/additionalProperties/anyOf/1/properties/visible/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
else {
errors = _errs121;
if(vErrors !== null){
if(_errs121){
vErrors.length = _errs121;
}
else {
vErrors = null;
}
}
}
}
if(data48.doc !== undefined){
if(typeof data48.doc !== "string"){
const err107 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/globals/additionalProperties/anyOf/1/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
}
}
else {
const err108 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
var _valid0 = _errs113 === errors;
valid34 = valid34 || _valid0;
}
if(!valid34){
const err109 = {instancePath:instancePath+"/globals/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/globals/additionalProperties/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
else {
errors = _errs110;
if(vErrors !== null){
if(_errs110){
vErrors.length = _errs110;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err110 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err110];
}
else {
vErrors.push(err110);
}
errors++;
}
}
if(data.kinds !== undefined){
let data54 = data.kinds;
if(data54 && typeof data54 == "object" && !Array.isArray(data54)){
for(const key18 in data54){
const _errs134 = errors;
if(typeof key18 === "string"){
if(!pattern2.test(key18)){
const err111 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key18};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
}
var valid39 = _errs134 === errors;
if(!valid39){
const err112 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/propertyNames",keyword:"propertyNames",params:{propertyName: key18},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
}
for(const key19 in data54){
let data55 = data54[key19];
if(data55 && typeof data55 == "object" && !Array.isArray(data55)){
for(const key20 in data55){
if(!((((((key20 === "doc") || (key20 === "agent")) || (key20 === "visible")) || (key20 === "fields")) || (key20 === "derived")) || (key20 === "checks"))){
const err113 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key20},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err113];
}
else {
vErrors.push(err113);
}
errors++;
}
}
if(data55.doc !== undefined){
if(typeof data55.doc !== "string"){
const err114 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
}
if(data55.agent !== undefined){
let data57 = data55.agent;
if(data57 && typeof data57 == "object" && !Array.isArray(data57)){
if(data57.seat === undefined){
const err115 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/required",keyword:"required",params:{missingProperty: "seat"},message:"must have required property '"+"seat"+"'"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
for(const key21 in data57){
if(!((key21 === "seat") || (key21 === "archetype"))){
const err116 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key21},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
}
if(data57.seat !== undefined){
let data58 = data57.seat;
if(typeof data58 === "string"){
if(!pattern2.test(data58)){
const err117 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/seat",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/properties/seat/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err117];
}
else {
vErrors.push(err117);
}
errors++;
}
}
else {
const err118 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/seat",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/properties/seat/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err118];
}
else {
vErrors.push(err118);
}
errors++;
}
}
if(data57.archetype !== undefined){
let data59 = data57.archetype;
if(((typeof data59 !== "string") && (!(typeof data59 == "number"))) && (typeof data59 !== "boolean")){
const err119 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent/archetype",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/properties/archetype/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.agent.properties.archetype.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err119];
}
else {
vErrors.push(err119);
}
errors++;
}
}
}
else {
const err120 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/agent",schemaPath:"#/properties/kinds/additionalProperties/properties/agent/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err120];
}
else {
vErrors.push(err120);
}
errors++;
}
}
if(data55.visible !== undefined){
let data60 = data55.visible;
const _errs149 = errors;
let valid43 = false;
const _errs150 = errors;
if(((typeof data60 !== "string") && (!(typeof data60 == "number"))) && (typeof data60 !== "boolean")){
const err121 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/anyOf/0/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.visible.anyOf[0].type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err121];
}
else {
vErrors.push(err121);
}
errors++;
}
var _valid2 = _errs150 === errors;
valid43 = valid43 || _valid2;
if(!valid43){
const _errs152 = errors;
if(data60 && typeof data60 == "object" && !Array.isArray(data60)){
for(const key22 in data60){
const _errs154 = errors;
if(typeof key22 === "string"){
if(!pattern2.test(key22)){
const err122 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/anyOf/1/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key22};
if(vErrors === null){
vErrors = [err122];
}
else {
vErrors.push(err122);
}
errors++;
}
}
var valid44 = _errs154 === errors;
if(!valid44){
const err123 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/anyOf/1/propertyNames",keyword:"propertyNames",params:{propertyName: key22},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err123];
}
else {
vErrors.push(err123);
}
errors++;
}
}
for(const key23 in data60){
let data61 = data60[key23];
if(((typeof data61 !== "string") && (!(typeof data61 == "number"))) && (typeof data61 !== "boolean")){
const err124 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key23.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/visible/anyOf/1/additionalProperties/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.visible.anyOf[1].additionalProperties.type},message:"must be string,number,boolean"};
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
else {
const err125 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err125];
}
else {
vErrors.push(err125);
}
errors++;
}
var _valid2 = _errs152 === errors;
valid43 = valid43 || _valid2;
}
if(!valid43){
const err126 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/visible/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err126];
}
else {
vErrors.push(err126);
}
errors++;
}
else {
errors = _errs149;
if(vErrors !== null){
if(_errs149){
vErrors.length = _errs149;
}
else {
vErrors = null;
}
}
}
}
if(data55.fields !== undefined){
let data62 = data55.fields;
if(data62 && typeof data62 == "object" && !Array.isArray(data62)){
for(const key24 in data62){
const _errs160 = errors;
if(typeof key24 === "string"){
if(!pattern2.test(key24)){
const err127 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key24};
if(vErrors === null){
vErrors = [err127];
}
else {
vErrors.push(err127);
}
errors++;
}
}
var valid46 = _errs160 === errors;
if(!valid46){
const err128 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/propertyNames",keyword:"propertyNames",params:{propertyName: key24},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err128];
}
else {
vErrors.push(err128);
}
errors++;
}
}
for(const key25 in data62){
let data63 = data62[key25];
const _errs163 = errors;
let valid48 = false;
const _errs164 = errors;
if(typeof data63 !== "string"){
const err129 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/0/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err129];
}
else {
vErrors.push(err129);
}
errors++;
}
var _valid3 = _errs164 === errors;
valid48 = valid48 || _valid3;
if(!valid48){
const _errs166 = errors;
if(data63 && typeof data63 == "object" && !Array.isArray(data63)){
if(data63.type === undefined){
const err130 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err130];
}
else {
vErrors.push(err130);
}
errors++;
}
for(const key26 in data63){
if(!(((((key26 === "type") || (key26 === "default")) || (key26 === "init")) || (key26 === "visible")) || (key26 === "doc"))){
const err131 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key26},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err131];
}
else {
vErrors.push(err131);
}
errors++;
}
}
if(data63.type !== undefined){
if(typeof data63.type !== "string"){
const err132 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err132];
}
else {
vErrors.push(err132);
}
errors++;
}
}
if(data63.init !== undefined){
let data65 = data63.init;
if(((typeof data65 !== "string") && (!(typeof data65 == "number"))) && (typeof data65 !== "boolean")){
const err133 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/init",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/properties/init/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.fields.additionalProperties.anyOf[1].properties.init.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err133];
}
else {
vErrors.push(err133);
}
errors++;
}
}
if(data63.visible !== undefined){
let data66 = data63.visible;
const _errs174 = errors;
let valid50 = false;
const _errs175 = errors;
if(((typeof data66 !== "string") && (!(typeof data66 == "number"))) && (typeof data66 !== "boolean")){
const err134 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/properties/visible/anyOf/0/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.fields.additionalProperties.anyOf[1].properties.visible.anyOf[0].type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err134];
}
else {
vErrors.push(err134);
}
errors++;
}
var _valid4 = _errs175 === errors;
valid50 = valid50 || _valid4;
if(!valid50){
const _errs177 = errors;
if(data66 && typeof data66 == "object" && !Array.isArray(data66)){
for(const key27 in data66){
const _errs179 = errors;
if(typeof key27 === "string"){
if(!pattern2.test(key27)){
const err135 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/properties/visible/anyOf/1/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key27};
if(vErrors === null){
vErrors = [err135];
}
else {
vErrors.push(err135);
}
errors++;
}
}
var valid51 = _errs179 === errors;
if(!valid51){
const err136 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/properties/visible/anyOf/1/propertyNames",keyword:"propertyNames",params:{propertyName: key27},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err136];
}
else {
vErrors.push(err136);
}
errors++;
}
}
for(const key28 in data66){
let data67 = data66[key28];
if(((typeof data67 !== "string") && (!(typeof data67 == "number"))) && (typeof data67 !== "boolean")){
const err137 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible/" + key28.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/properties/visible/anyOf/1/additionalProperties/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.fields.additionalProperties.anyOf[1].properties.visible.anyOf[1].additionalProperties.type},message:"must be string,number,boolean"};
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
const err138 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/properties/visible/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err138];
}
else {
vErrors.push(err138);
}
errors++;
}
var _valid4 = _errs177 === errors;
valid50 = valid50 || _valid4;
}
if(!valid50){
const err139 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/visible",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/properties/visible/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err139];
}
else {
vErrors.push(err139);
}
errors++;
}
else {
errors = _errs174;
if(vErrors !== null){
if(_errs174){
vErrors.length = _errs174;
}
else {
vErrors = null;
}
}
}
}
if(data63.doc !== undefined){
if(typeof data63.doc !== "string"){
const err140 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err140];
}
else {
vErrors.push(err140);
}
errors++;
}
}
}
else {
const err141 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err141];
}
else {
vErrors.push(err141);
}
errors++;
}
var _valid3 = _errs166 === errors;
valid48 = valid48 || _valid3;
}
if(!valid48){
const err142 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields/" + key25.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/fields/additionalProperties/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err142];
}
else {
vErrors.push(err142);
}
errors++;
}
else {
errors = _errs163;
if(vErrors !== null){
if(_errs163){
vErrors.length = _errs163;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err143 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields",schemaPath:"#/properties/kinds/additionalProperties/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err143];
}
else {
vErrors.push(err143);
}
errors++;
}
}
if(data55.derived !== undefined){
let data69 = data55.derived;
if(data69 && typeof data69 == "object" && !Array.isArray(data69)){
for(const key29 in data69){
const _errs187 = errors;
if(typeof key29 === "string"){
if(!pattern2.test(key29)){
const err144 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key29};
if(vErrors === null){
vErrors = [err144];
}
else {
vErrors.push(err144);
}
errors++;
}
}
var valid53 = _errs187 === errors;
if(!valid53){
const err145 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/propertyNames",keyword:"propertyNames",params:{propertyName: key29},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err145];
}
else {
vErrors.push(err145);
}
errors++;
}
}
for(const key30 in data69){
let data70 = data69[key30];
if(data70 && typeof data70 == "object" && !Array.isArray(data70)){
if(data70.type === undefined){
const err146 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err146];
}
else {
vErrors.push(err146);
}
errors++;
}
if(data70.value === undefined){
const err147 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/required",keyword:"required",params:{missingProperty: "value"},message:"must have required property '"+"value"+"'"};
if(vErrors === null){
vErrors = [err147];
}
else {
vErrors.push(err147);
}
errors++;
}
for(const key31 in data70){
if(!((((key31 === "type") || (key31 === "value")) || (key31 === "each")) || (key31 === "doc"))){
const err148 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key31},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err148];
}
else {
vErrors.push(err148);
}
errors++;
}
}
if(data70.type !== undefined){
if(typeof data70.type !== "string"){
const err149 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err149];
}
else {
vErrors.push(err149);
}
errors++;
}
}
if(data70.value !== undefined){
let data72 = data70.value;
if(((typeof data72 !== "string") && (!(typeof data72 == "number"))) && (typeof data72 !== "boolean")){
const err150 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/value",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/value/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.derived.additionalProperties.properties.value.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err150];
}
else {
vErrors.push(err150);
}
errors++;
}
}
if(data70.each !== undefined){
let data73 = data70.each;
if(typeof data73 === "string"){
if(!pattern2.test(data73)){
const err151 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/each",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/each/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err151];
}
else {
vErrors.push(err151);
}
errors++;
}
}
else {
const err152 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/each",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/each/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err152];
}
else {
vErrors.push(err152);
}
errors++;
}
}
if(data70.doc !== undefined){
if(typeof data70.doc !== "string"){
const err153 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
const err154 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived/" + key30.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/properties/derived/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err155 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/derived",schemaPath:"#/properties/kinds/additionalProperties/properties/derived/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err155];
}
else {
vErrors.push(err155);
}
errors++;
}
}
if(data55.checks !== undefined){
let data75 = data55.checks;
if(Array.isArray(data75)){
const len8 = data75.length;
for(let i11=0; i11<len8; i11++){
let data76 = data75[i11];
if(data76 && typeof data76 == "object" && !Array.isArray(data76)){
if(data76.that === undefined){
const err156 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/required",keyword:"required",params:{missingProperty: "that"},message:"must have required property '"+"that"+"'"};
if(vErrors === null){
vErrors = [err156];
}
else {
vErrors.push(err156);
}
errors++;
}
if(data76.message === undefined){
const err157 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/required",keyword:"required",params:{missingProperty: "message"},message:"must have required property '"+"message"+"'"};
if(vErrors === null){
vErrors = [err157];
}
else {
vErrors.push(err157);
}
errors++;
}
for(const key32 in data76){
if(!((key32 === "that") || (key32 === "message"))){
const err158 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key32},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err158];
}
else {
vErrors.push(err158);
}
errors++;
}
}
if(data76.that !== undefined){
let data77 = data76.that;
if(((typeof data77 !== "string") && (!(typeof data77 == "number"))) && (typeof data77 !== "boolean")){
const err159 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11+"/that",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/properties/that/type",keyword:"type",params:{type: schema11.properties.kinds.additionalProperties.properties.checks.items.properties.that.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err159];
}
else {
vErrors.push(err159);
}
errors++;
}
}
if(data76.message !== undefined){
if(typeof data76.message !== "string"){
const err160 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11+"/message",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/properties/message/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
const err161 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks/" + i11,schemaPath:"#/properties/kinds/additionalProperties/properties/checks/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err162 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1")+"/checks",schemaPath:"#/properties/kinds/additionalProperties/properties/checks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err162];
}
else {
vErrors.push(err162);
}
errors++;
}
}
}
else {
const err163 = {instancePath:instancePath+"/kinds/" + key19.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/kinds/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err163];
}
else {
vErrors.push(err163);
}
errors++;
}
}
}
else {
const err164 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err164];
}
else {
vErrors.push(err164);
}
errors++;
}
}
if(data.relations !== undefined){
let data79 = data.relations;
if(data79 && typeof data79 == "object" && !Array.isArray(data79)){
for(const key33 in data79){
const _errs211 = errors;
if(typeof key33 === "string"){
if(!pattern2.test(key33)){
const err165 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key33};
if(vErrors === null){
vErrors = [err165];
}
else {
vErrors.push(err165);
}
errors++;
}
}
var valid59 = _errs211 === errors;
if(!valid59){
const err166 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/propertyNames",keyword:"propertyNames",params:{propertyName: key33},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err166];
}
else {
vErrors.push(err166);
}
errors++;
}
}
for(const key34 in data79){
let data80 = data79[key34];
if(data80 && typeof data80 == "object" && !Array.isArray(data80)){
if(data80.from === undefined){
const err167 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err167];
}
else {
vErrors.push(err167);
}
errors++;
}
if(data80.to === undefined){
const err168 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err168];
}
else {
vErrors.push(err168);
}
errors++;
}
for(const key35 in data80){
if(!((((key35 === "from") || (key35 === "to")) || (key35 === "inverse")) || (key35 === "doc"))){
const err169 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key35},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err169];
}
else {
vErrors.push(err169);
}
errors++;
}
}
if(data80.from !== undefined){
let data81 = data80.from;
if(typeof data81 === "string"){
if(!pattern2.test(data81)){
const err170 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/from",schemaPath:"#/properties/relations/additionalProperties/properties/from/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err170];
}
else {
vErrors.push(err170);
}
errors++;
}
}
else {
const err171 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/from",schemaPath:"#/properties/relations/additionalProperties/properties/from/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err171];
}
else {
vErrors.push(err171);
}
errors++;
}
}
if(data80.to !== undefined){
let data82 = data80.to;
if(typeof data82 === "string"){
if(!pattern2.test(data82)){
const err172 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/to",schemaPath:"#/properties/relations/additionalProperties/properties/to/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err172];
}
else {
vErrors.push(err172);
}
errors++;
}
}
else {
const err173 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/to",schemaPath:"#/properties/relations/additionalProperties/properties/to/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err173];
}
else {
vErrors.push(err173);
}
errors++;
}
}
if(data80.inverse !== undefined){
let data83 = data80.inverse;
if(typeof data83 === "string"){
if(!pattern2.test(data83)){
const err174 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/inverse",schemaPath:"#/properties/relations/additionalProperties/properties/inverse/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err174];
}
else {
vErrors.push(err174);
}
errors++;
}
}
else {
const err175 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/inverse",schemaPath:"#/properties/relations/additionalProperties/properties/inverse/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err175];
}
else {
vErrors.push(err175);
}
errors++;
}
}
if(data80.doc !== undefined){
if(typeof data80.doc !== "string"){
const err176 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/relations/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
const err177 = {instancePath:instancePath+"/relations/" + key34.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/relations/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err178 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err178];
}
else {
vErrors.push(err178);
}
errors++;
}
}
if(data.signals !== undefined){
let data85 = data.signals;
if(data85 && typeof data85 == "object" && !Array.isArray(data85)){
for(const key36 in data85){
const _errs226 = errors;
if(typeof key36 === "string"){
if(!pattern23.test(key36)){
const err179 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"+"\"",propertyName:key36};
if(vErrors === null){
vErrors = [err179];
}
else {
vErrors.push(err179);
}
errors++;
}
}
var valid62 = _errs226 === errors;
if(!valid62){
const err180 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/propertyNames",keyword:"propertyNames",params:{propertyName: key36},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err180];
}
else {
vErrors.push(err180);
}
errors++;
}
}
for(const key37 in data85){
let data86 = data85[key37];
if(data86 && typeof data86 == "object" && !Array.isArray(data86)){
for(const key38 in data86){
if(!((key38 === "params") || (key38 === "doc"))){
const err181 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key38},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err181];
}
else {
vErrors.push(err181);
}
errors++;
}
}
if(data86.params !== undefined){
let data87 = data86.params;
if(data87 && typeof data87 == "object" && !Array.isArray(data87)){
for(const key39 in data87){
const _errs233 = errors;
if(typeof key39 === "string"){
if(!pattern2.test(key39)){
const err182 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/signals/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key39};
if(vErrors === null){
vErrors = [err182];
}
else {
vErrors.push(err182);
}
errors++;
}
}
var valid65 = _errs233 === errors;
if(!valid65){
const err183 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/signals/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key39},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err183];
}
else {
vErrors.push(err183);
}
errors++;
}
}
for(const key40 in data87){
if(typeof data87[key40] !== "string"){
const err184 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key40.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/properties/params/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err184];
}
else {
vErrors.push(err184);
}
errors++;
}
}
}
else {
const err185 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/signals/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err185];
}
else {
vErrors.push(err185);
}
errors++;
}
}
if(data86.doc !== undefined){
if(typeof data86.doc !== "string"){
const err186 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/signals/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err186];
}
else {
vErrors.push(err186);
}
errors++;
}
}
}
else {
const err187 = {instancePath:instancePath+"/signals/" + key37.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/signals/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err187];
}
else {
vErrors.push(err187);
}
errors++;
}
}
}
else {
const err188 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err188];
}
else {
vErrors.push(err188);
}
errors++;
}
}
if(data.reactions !== undefined){
let data90 = data.reactions;
if(Array.isArray(data90)){
const len9 = data90.length;
for(let i12=0; i12<len9; i12++){
let data91 = data90[i12];
if(data91 && typeof data91 == "object" && !Array.isArray(data91)){
if(data91.on === undefined){
const err189 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/required",keyword:"required",params:{missingProperty: "on"},message:"must have required property '"+"on"+"'"};
if(vErrors === null){
vErrors = [err189];
}
else {
vErrors.push(err189);
}
errors++;
}
if(data91.do === undefined){
const err190 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err190];
}
else {
vErrors.push(err190);
}
errors++;
}
for(const key41 in data91){
if(!((((key41 === "on") || (key41 === "when")) || (key41 === "do")) || (key41 === "doc"))){
const err191 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key41},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err191];
}
else {
vErrors.push(err191);
}
errors++;
}
}
if(data91.on !== undefined){
let data92 = data91.on;
if(typeof data92 === "string"){
if(!pattern23.test(data92)){
const err192 = {instancePath:instancePath+"/reactions/" + i12+"/on",schemaPath:"#/properties/reactions/items/properties/on/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"+"\""};
if(vErrors === null){
vErrors = [err192];
}
else {
vErrors.push(err192);
}
errors++;
}
}
else {
const err193 = {instancePath:instancePath+"/reactions/" + i12+"/on",schemaPath:"#/properties/reactions/items/properties/on/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err193];
}
else {
vErrors.push(err193);
}
errors++;
}
}
if(data91.when !== undefined){
let data93 = data91.when;
if(((typeof data93 !== "string") && (!(typeof data93 == "number"))) && (typeof data93 !== "boolean")){
const err194 = {instancePath:instancePath+"/reactions/" + i12+"/when",schemaPath:"#/properties/reactions/items/properties/when/type",keyword:"type",params:{type: schema11.properties.reactions.items.properties.when.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err194];
}
else {
vErrors.push(err194);
}
errors++;
}
}
if(data91.do !== undefined){
let data94 = data91.do;
if(Array.isArray(data94)){
const len10 = data94.length;
for(let i13=0; i13<len10; i13++){
if(!(validate11(data94[i13], {instancePath:instancePath+"/reactions/" + i12+"/do/" + i13,parentData:data94,parentDataProperty:i13,rootData}))){
vErrors = vErrors === null ? validate11.errors : vErrors.concat(validate11.errors);
errors = vErrors.length;
}
}
}
else {
const err195 = {instancePath:instancePath+"/reactions/" + i12+"/do",schemaPath:"#/properties/reactions/items/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err195];
}
else {
vErrors.push(err195);
}
errors++;
}
}
if(data91.doc !== undefined){
if(typeof data91.doc !== "string"){
const err196 = {instancePath:instancePath+"/reactions/" + i12+"/doc",schemaPath:"#/properties/reactions/items/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err196];
}
else {
vErrors.push(err196);
}
errors++;
}
}
}
else {
const err197 = {instancePath:instancePath+"/reactions/" + i12,schemaPath:"#/properties/reactions/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err198 = {instancePath:instancePath+"/reactions",schemaPath:"#/properties/reactions/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err198];
}
else {
vErrors.push(err198);
}
errors++;
}
}
if(data.procedures !== undefined){
let data97 = data.procedures;
if(data97 && typeof data97 == "object" && !Array.isArray(data97)){
for(const key42 in data97){
const _errs255 = errors;
if(typeof key42 === "string"){
if(!pattern2.test(key42)){
const err199 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key42};
if(vErrors === null){
vErrors = [err199];
}
else {
vErrors.push(err199);
}
errors++;
}
}
var valid72 = _errs255 === errors;
if(!valid72){
const err200 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/propertyNames",keyword:"propertyNames",params:{propertyName: key42},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err200];
}
else {
vErrors.push(err200);
}
errors++;
}
}
for(const key43 in data97){
let data98 = data97[key43];
if(data98 && typeof data98 == "object" && !Array.isArray(data98)){
if(data98.do === undefined){
const err201 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/required",keyword:"required",params:{missingProperty: "do"},message:"must have required property '"+"do"+"'"};
if(vErrors === null){
vErrors = [err201];
}
else {
vErrors.push(err201);
}
errors++;
}
for(const key44 in data98){
if(!((((key44 === "params") || (key44 === "returns")) || (key44 === "do")) || (key44 === "doc"))){
const err202 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key44},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err202];
}
else {
vErrors.push(err202);
}
errors++;
}
}
if(data98.params !== undefined){
let data99 = data98.params;
if(data99 && typeof data99 == "object" && !Array.isArray(data99)){
for(const key45 in data99){
const _errs262 = errors;
if(typeof key45 === "string"){
if(!pattern2.test(key45)){
const err203 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/procedures/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key45};
if(vErrors === null){
vErrors = [err203];
}
else {
vErrors.push(err203);
}
errors++;
}
}
var valid75 = _errs262 === errors;
if(!valid75){
const err204 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/procedures/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key45},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err204];
}
else {
vErrors.push(err204);
}
errors++;
}
}
for(const key46 in data99){
if(typeof data99[key46] !== "string"){
const err205 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key46.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/properties/params/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err205];
}
else {
vErrors.push(err205);
}
errors++;
}
}
}
else {
const err206 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/procedures/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err206];
}
else {
vErrors.push(err206);
}
errors++;
}
}
if(data98.returns !== undefined){
let data101 = data98.returns;
if(data101 && typeof data101 == "object" && !Array.isArray(data101)){
for(const key47 in data101){
const _errs268 = errors;
if(typeof key47 === "string"){
if(!pattern2.test(key47)){
const err207 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/procedures/additionalProperties/properties/returns/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key47};
if(vErrors === null){
vErrors = [err207];
}
else {
vErrors.push(err207);
}
errors++;
}
}
var valid77 = _errs268 === errors;
if(!valid77){
const err208 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/procedures/additionalProperties/properties/returns/propertyNames",keyword:"propertyNames",params:{propertyName: key47},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err208];
}
else {
vErrors.push(err208);
}
errors++;
}
}
for(const key48 in data101){
if(typeof data101[key48] !== "string"){
const err209 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns/" + key48.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/properties/returns/additionalProperties/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
const err210 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/returns",schemaPath:"#/properties/procedures/additionalProperties/properties/returns/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err210];
}
else {
vErrors.push(err210);
}
errors++;
}
}
if(data98.do !== undefined){
let data103 = data98.do;
if(Array.isArray(data103)){
const len11 = data103.length;
for(let i14=0; i14<len11; i14++){
if(!(validate11(data103[i14], {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/do/" + i14,parentData:data103,parentDataProperty:i14,rootData}))){
vErrors = vErrors === null ? validate11.errors : vErrors.concat(validate11.errors);
errors = vErrors.length;
}
}
}
else {
const err211 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/do",schemaPath:"#/properties/procedures/additionalProperties/properties/do/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err211];
}
else {
vErrors.push(err211);
}
errors++;
}
}
if(data98.doc !== undefined){
if(typeof data98.doc !== "string"){
const err212 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/procedures/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err212];
}
else {
vErrors.push(err212);
}
errors++;
}
}
}
else {
const err213 = {instancePath:instancePath+"/procedures/" + key43.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/procedures/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err214 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err214];
}
else {
vErrors.push(err214);
}
errors++;
}
}
if(data.intents !== undefined){
let data106 = data.intents;
if(data106 && typeof data106 == "object" && !Array.isArray(data106)){
for(const key49 in data106){
const _errs279 = errors;
if(typeof key49 === "string"){
if(!pattern2.test(key49)){
const err215 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key49};
if(vErrors === null){
vErrors = [err215];
}
else {
vErrors.push(err215);
}
errors++;
}
}
var valid81 = _errs279 === errors;
if(!valid81){
const err216 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/propertyNames",keyword:"propertyNames",params:{propertyName: key49},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err216];
}
else {
vErrors.push(err216);
}
errors++;
}
}
for(const key50 in data106){
let data107 = data106[key50];
if(data107 && typeof data107 == "object" && !Array.isArray(data107)){
if(data107.effects === undefined){
const err217 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/required",keyword:"required",params:{missingProperty: "effects"},message:"must have required property '"+"effects"+"'"};
if(vErrors === null){
vErrors = [err217];
}
else {
vErrors.push(err217);
}
errors++;
}
for(const key51 in data107){
if(!((((key51 === "doc") || (key51 === "params")) || (key51 === "gate")) || (key51 === "effects"))){
const err218 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key51},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err218];
}
else {
vErrors.push(err218);
}
errors++;
}
}
if(data107.doc !== undefined){
if(typeof data107.doc !== "string"){
const err219 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/doc",schemaPath:"#/properties/intents/additionalProperties/properties/doc/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err219];
}
else {
vErrors.push(err219);
}
errors++;
}
}
if(data107.params !== undefined){
let data109 = data107.params;
if(data109 && typeof data109 == "object" && !Array.isArray(data109)){
for(const key52 in data109){
const _errs288 = errors;
if(typeof key52 === "string"){
if(!pattern2.test(key52)){
const err220 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key52};
if(vErrors === null){
vErrors = [err220];
}
else {
vErrors.push(err220);
}
errors++;
}
}
var valid84 = _errs288 === errors;
if(!valid84){
const err221 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/propertyNames",keyword:"propertyNames",params:{propertyName: key52},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err221];
}
else {
vErrors.push(err221);
}
errors++;
}
}
for(const key53 in data109){
let data110 = data109[key53];
const _errs291 = errors;
let valid86 = false;
const _errs292 = errors;
if(typeof data110 !== "string"){
const err222 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/0/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err222];
}
else {
vErrors.push(err222);
}
errors++;
}
var _valid5 = _errs292 === errors;
valid86 = valid86 || _valid5;
if(!valid86){
const _errs294 = errors;
if(data110 && typeof data110 == "object" && !Array.isArray(data110)){
if(data110.type === undefined){
const err223 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/required",keyword:"required",params:{missingProperty: "type"},message:"must have required property '"+"type"+"'"};
if(vErrors === null){
vErrors = [err223];
}
else {
vErrors.push(err223);
}
errors++;
}
for(const key54 in data110){
if(!(((key54 === "type") || (key54 === "in")) || (key54 === "range"))){
const err224 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key54},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err224];
}
else {
vErrors.push(err224);
}
errors++;
}
}
if(data110.type !== undefined){
if(typeof data110.type !== "string"){
const err225 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/type",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/type/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err225];
}
else {
vErrors.push(err225);
}
errors++;
}
}
if(data110.in !== undefined){
let data112 = data110.in;
if(((typeof data112 !== "string") && (!(typeof data112 == "number"))) && (typeof data112 !== "boolean")){
const err226 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/in",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/in/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.params.additionalProperties.anyOf[1].properties.in.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err226];
}
else {
vErrors.push(err226);
}
errors++;
}
}
if(data110.range !== undefined){
let data113 = data110.range;
if(data113 && typeof data113 == "object" && !Array.isArray(data113)){
if(data113.min === undefined){
const err227 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required",keyword:"required",params:{missingProperty: "min"},message:"must have required property '"+"min"+"'"};
if(vErrors === null){
vErrors = [err227];
}
else {
vErrors.push(err227);
}
errors++;
}
if(data113.max === undefined){
const err228 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/required",keyword:"required",params:{missingProperty: "max"},message:"must have required property '"+"max"+"'"};
if(vErrors === null){
vErrors = [err228];
}
else {
vErrors.push(err228);
}
errors++;
}
for(const key55 in data113){
if(!(((key55 === "min") || (key55 === "max")) || (key55 === "step"))){
const err229 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key55},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err229];
}
else {
vErrors.push(err229);
}
errors++;
}
}
if(data113.min !== undefined){
let data114 = data113.min;
if(((typeof data114 !== "string") && (!(typeof data114 == "number"))) && (typeof data114 !== "boolean")){
const err230 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/min",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/properties/min/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.params.additionalProperties.anyOf[1].properties.range.properties.min.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err230];
}
else {
vErrors.push(err230);
}
errors++;
}
}
if(data113.max !== undefined){
let data115 = data113.max;
if(((typeof data115 !== "string") && (!(typeof data115 == "number"))) && (typeof data115 !== "boolean")){
const err231 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/max",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/properties/max/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.params.additionalProperties.anyOf[1].properties.range.properties.max.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err231];
}
else {
vErrors.push(err231);
}
errors++;
}
}
if(data113.step !== undefined){
let data116 = data113.step;
if(((typeof data116 !== "string") && (!(typeof data116 == "number"))) && (typeof data116 !== "boolean")){
const err232 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/range/step",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/properties/step/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.params.additionalProperties.anyOf[1].properties.range.properties.step.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err232];
}
else {
vErrors.push(err232);
}
errors++;
}
}
}
else {
const err233 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1")+"/range",schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/properties/range/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err233];
}
else {
vErrors.push(err233);
}
errors++;
}
}
}
else {
const err234 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err234];
}
else {
vErrors.push(err234);
}
errors++;
}
var _valid5 = _errs294 === errors;
valid86 = valid86 || _valid5;
}
if(!valid86){
const err235 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params/" + key53.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/properties/params/additionalProperties/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err235];
}
else {
vErrors.push(err235);
}
errors++;
}
else {
errors = _errs291;
if(vErrors !== null){
if(_errs291){
vErrors.length = _errs291;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err236 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/params",schemaPath:"#/properties/intents/additionalProperties/properties/params/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err236];
}
else {
vErrors.push(err236);
}
errors++;
}
}
if(data107.gate !== undefined){
let data117 = data107.gate;
const _errs311 = errors;
let valid89 = false;
const _errs312 = errors;
if(((typeof data117 !== "string") && (!(typeof data117 == "number"))) && (typeof data117 !== "boolean")){
const err237 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf/0/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.gate.anyOf[0].type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err237];
}
else {
vErrors.push(err237);
}
errors++;
}
var _valid6 = _errs312 === errors;
valid89 = valid89 || _valid6;
if(!valid89){
const _errs314 = errors;
if(Array.isArray(data117)){
const len12 = data117.length;
for(let i15=0; i15<len12; i15++){
let data118 = data117[i15];
if(((typeof data118 !== "string") && (!(typeof data118 == "number"))) && (typeof data118 !== "boolean")){
const err238 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate/" + i15,schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf/1/items/type",keyword:"type",params:{type: schema11.properties.intents.additionalProperties.properties.gate.anyOf[1].items.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err238];
}
else {
vErrors.push(err238);
}
errors++;
}
}
}
else {
const err239 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf/1/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err239];
}
else {
vErrors.push(err239);
}
errors++;
}
var _valid6 = _errs314 === errors;
valid89 = valid89 || _valid6;
}
if(!valid89){
const err240 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/gate",schemaPath:"#/properties/intents/additionalProperties/properties/gate/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err240];
}
else {
vErrors.push(err240);
}
errors++;
}
else {
errors = _errs311;
if(vErrors !== null){
if(_errs311){
vErrors.length = _errs311;
}
else {
vErrors = null;
}
}
}
}
if(data107.effects !== undefined){
let data119 = data107.effects;
if(Array.isArray(data119)){
const len13 = data119.length;
for(let i16=0; i16<len13; i16++){
if(!(validate11(data119[i16], {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects/" + i16,parentData:data119,parentDataProperty:i16,rootData}))){
vErrors = vErrors === null ? validate11.errors : vErrors.concat(validate11.errors);
errors = vErrors.length;
}
}
}
else {
const err241 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1")+"/effects",schemaPath:"#/properties/intents/additionalProperties/properties/effects/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err241];
}
else {
vErrors.push(err241);
}
errors++;
}
}
}
else {
const err242 = {instancePath:instancePath+"/intents/" + key50.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/intents/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err242];
}
else {
vErrors.push(err242);
}
errors++;
}
}
}
else {
const err243 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err243];
}
else {
vErrors.push(err243);
}
errors++;
}
}
if(data.menus !== undefined){
let data121 = data.menus;
if(data121 && typeof data121 == "object" && !Array.isArray(data121)){
for(const key56 in data121){
const _errs323 = errors;
if(typeof key56 === "string"){
if(!pattern2.test(key56)){
const err244 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key56};
if(vErrors === null){
vErrors = [err244];
}
else {
vErrors.push(err244);
}
errors++;
}
}
var valid94 = _errs323 === errors;
if(!valid94){
const err245 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/propertyNames",keyword:"propertyNames",params:{propertyName: key56},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err245];
}
else {
vErrors.push(err245);
}
errors++;
}
}
for(const key57 in data121){
let data122 = data121[key57];
if(Array.isArray(data122)){
const len14 = data122.length;
for(let i17=0; i17<len14; i17++){
let data123 = data122[i17];
if(typeof data123 === "string"){
if(!pattern2.test(data123)){
const err246 = {instancePath:instancePath+"/menus/" + key57.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i17,schemaPath:"#/properties/menus/additionalProperties/items/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err246];
}
else {
vErrors.push(err246);
}
errors++;
}
}
else {
const err247 = {instancePath:instancePath+"/menus/" + key57.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + i17,schemaPath:"#/properties/menus/additionalProperties/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err247];
}
else {
vErrors.push(err247);
}
errors++;
}
}
let i18 = data122.length;
let j3;
if(i18 > 1){
const indices3 = {};
for(;i18--;){
let item3 = data122[i18];
if(typeof item3 !== "string"){
continue;
}
if(typeof indices3[item3] == "number"){
j3 = indices3[item3];
const err248 = {instancePath:instancePath+"/menus/" + key57.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/menus/additionalProperties/uniqueItems",keyword:"uniqueItems",params:{i: i18, j: j3},message:"must NOT have duplicate items (items ## "+j3+" and "+i18+" are identical)"};
if(vErrors === null){
vErrors = [err248];
}
else {
vErrors.push(err248);
}
errors++;
break;
}
indices3[item3] = i18;
}
}
}
else {
const err249 = {instancePath:instancePath+"/menus/" + key57.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/menus/additionalProperties/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err249];
}
else {
vErrors.push(err249);
}
errors++;
}
}
}
else {
const err250 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err250];
}
else {
vErrors.push(err250);
}
errors++;
}
}
if(data.flow !== undefined){
let data124 = data.flow;
if(Array.isArray(data124)){
const len15 = data124.length;
for(let i19=0; i19<len15; i19++){
if(!(validate11(data124[i19], {instancePath:instancePath+"/flow/" + i19,parentData:data124,parentDataProperty:i19,rootData}))){
vErrors = vErrors === null ? validate11.errors : vErrors.concat(validate11.errors);
errors = vErrors.length;
}
}
}
else {
const err251 = {instancePath:instancePath+"/flow",schemaPath:"#/properties/flow/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err251];
}
else {
vErrors.push(err251);
}
errors++;
}
}
}
else {
const err252 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err252];
}
else {
vErrors.push(err252);
}
errors++;
}
validate10.errors = vErrors;
return errors === 0;
}

export const extension = validate16;
const schema13 = {"type":"object","additionalProperties":false,"properties":{"format":{"const":3},"extension":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"extends":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"uses":{"type":["object","array"]},"seats":{"type":["object","array"]},"enums":{"type":["object","array"]},"tables":{"type":["object","array"]},"space":{"type":["object","array"]},"globals":{"type":["object","array"]},"kinds":{"type":["object","array"]},"relations":{"type":["object","array"]},"signals":{"type":["object","array"]},"reactions":{"type":["object","array"]},"procedures":{"type":["object","array"]},"intents":{"type":["object","array"]},"menus":{"type":["object","array"]},"flow":{"type":["object","array"]}},"required":["format","extension","extends"]};

function validate16(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(!(func2.call(schema13.properties, key0))){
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
if(3 !== data.format){
const err4 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 3},message:"must be equal to constant"};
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
const err21 = {instancePath:instancePath+"/uses",schemaPath:"#/properties/uses/type",keyword:"type",params:{type: schema13.properties.uses.type},message:"must be object,array"};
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
const err22 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/type",keyword:"type",params:{type: schema13.properties.seats.type},message:"must be object,array"};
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
const err23 = {instancePath:instancePath+"/enums",schemaPath:"#/properties/enums/type",keyword:"type",params:{type: schema13.properties.enums.type},message:"must be object,array"};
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
const err24 = {instancePath:instancePath+"/tables",schemaPath:"#/properties/tables/type",keyword:"type",params:{type: schema13.properties.tables.type},message:"must be object,array"};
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
const err25 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/type",keyword:"type",params:{type: schema13.properties.space.type},message:"must be object,array"};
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
const err26 = {instancePath:instancePath+"/globals",schemaPath:"#/properties/globals/type",keyword:"type",params:{type: schema13.properties.globals.type},message:"must be object,array"};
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
const err27 = {instancePath:instancePath+"/kinds",schemaPath:"#/properties/kinds/type",keyword:"type",params:{type: schema13.properties.kinds.type},message:"must be object,array"};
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
const err28 = {instancePath:instancePath+"/relations",schemaPath:"#/properties/relations/type",keyword:"type",params:{type: schema13.properties.relations.type},message:"must be object,array"};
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
const err29 = {instancePath:instancePath+"/signals",schemaPath:"#/properties/signals/type",keyword:"type",params:{type: schema13.properties.signals.type},message:"must be object,array"};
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
const err30 = {instancePath:instancePath+"/reactions",schemaPath:"#/properties/reactions/type",keyword:"type",params:{type: schema13.properties.reactions.type},message:"must be object,array"};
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
const err31 = {instancePath:instancePath+"/procedures",schemaPath:"#/properties/procedures/type",keyword:"type",params:{type: schema13.properties.procedures.type},message:"must be object,array"};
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
const err32 = {instancePath:instancePath+"/intents",schemaPath:"#/properties/intents/type",keyword:"type",params:{type: schema13.properties.intents.type},message:"must be object,array"};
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
const err33 = {instancePath:instancePath+"/menus",schemaPath:"#/properties/menus/type",keyword:"type",params:{type: schema13.properties.menus.type},message:"must be object,array"};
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
const err34 = {instancePath:instancePath+"/flow",schemaPath:"#/properties/flow/type",keyword:"type",params:{type: schema13.properties.flow.type},message:"must be object,array"};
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
const err35 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
validate16.errors = vErrors;
return errors === 0;
}

export const kit = validate17;
const schema14 = {"$defs":{"effect":{"oneOf":[{"type":"object","additionalProperties":false,"properties":{"let":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["let"]},{"type":"object","additionalProperties":false,"properties":{"roll":{"type":"object","additionalProperties":false,"properties":{"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"n":{"type":["string","number","boolean"]},"d":{"type":["string","number","boolean"]}},"required":["as","d"]}},"required":["roll"]},{"type":"object","additionalProperties":false,"properties":{"set":{"type":"object","minProperties":1,"additionalProperties":{"type":["string","number","boolean"]}}},"required":["set"]},{"type":"object","additionalProperties":false,"properties":{"at":{"type":["string","number","boolean"]},"set":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["at","set"]},{"type":"object","additionalProperties":false,"properties":{"create":{"type":"object","additionalProperties":false,"properties":{"kind":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"as":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"fields":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["kind"]}},"required":["create"]},{"type":"object","additionalProperties":false,"properties":{"destroy":{"type":["string","number","boolean"]}},"required":["destroy"]},{"type":"object","additionalProperties":false,"properties":{"link":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["link"]},{"type":"object","additionalProperties":false,"properties":{"unlink":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":["string","number","boolean"]},"to":{"type":["string","number","boolean"]}},"required":["rel","from","to"]}},"required":["unlink"]},{"type":"object","additionalProperties":false,"properties":{"if":{"type":["string","number","boolean"]},"then":{"type":"array","items":{"$ref":"#/$defs/effect"}},"else":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["if","then"]},{"type":"object","additionalProperties":false,"properties":{"each":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"in":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["each","in","do"]},{"type":"object","additionalProperties":false,"properties":{"while":{"type":["string","number","boolean"]},"do":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["while","do"]},{"type":"object","additionalProperties":false,"properties":{"prompt":{"type":"object","additionalProperties":false,"properties":{"agent":{"type":["string","number","boolean"]},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"offer":{"type":"array","items":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"minItems":1},"repeat":{"type":"boolean"},"ifNone":{"type":"array","items":{"$ref":"#/$defs/effect"}}},"required":["agent","offer"]}},"required":["prompt"]},{"type":"object","additionalProperties":false,"properties":{"done":{"const":true}},"required":["done"]},{"type":"object","additionalProperties":false,"properties":{"emit":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["emit"]},{"type":"object","additionalProperties":false,"properties":{"call":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"with":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"as":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"}}},"required":["call"]},{"type":"object","additionalProperties":false,"properties":{"checkpoint":{"anyOf":[{"type":"string","minLength":1},{"const":true}]}},"required":["checkpoint"]}]}},"type":"object","additionalProperties":false,"properties":{"format":{"const":3},"kit":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"patterns":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"params":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"default":{}},"required":[]}},"emits":{"type":"object"}},"required":["params","emits"]}}},"required":["format","kit","patterns"]};

function validate17(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(3 !== data.format){
const err4 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 3},message:"must be equal to constant"};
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
validate17.errors = vErrors;
return errors === 0;
}

export const behaviorSet = validate18;
const schema15 = {"type":"object","additionalProperties":false,"properties":{"format":{"const":3},"behaviorSet":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"extensions":{"type":"array","items":{"type":"string"},"uniqueItems":true},"behaviors":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"scores":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}},"chooseParam":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"goals":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"name":{"type":"string"},"when":{"type":["string","number","boolean"]},"scale":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"number"}}},"required":["name","when","scale"]}}},"required":[]}}},"required":["format","behaviorSet","ruleset","behaviors"]};

function validate18(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(3 !== data.format){
const err5 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 3},message:"must be equal to constant"};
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
let data12 = data10.scores;
if(data12 && typeof data12 == "object" && !Array.isArray(data12)){
for(const key6 in data12){
const _errs32 = errors;
if(typeof key6 === "string"){
if(!pattern2.test(key6)){
const err26 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores",schemaPath:"#/properties/behaviors/additionalProperties/properties/scores/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key6};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
var valid9 = _errs32 === errors;
if(!valid9){
const err27 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores",schemaPath:"#/properties/behaviors/additionalProperties/properties/scores/propertyNames",keyword:"propertyNames",params:{propertyName: key6},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
for(const key7 in data12){
let data13 = data12[key7];
if(((typeof data13 !== "string") && (!(typeof data13 == "number"))) && (typeof data13 !== "boolean")){
const err28 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/scores/additionalProperties/type",keyword:"type",params:{type: schema15.properties.behaviors.additionalProperties.properties.scores.additionalProperties.type},message:"must be string,number,boolean"};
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
const err29 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores",schemaPath:"#/properties/behaviors/additionalProperties/properties/scores/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
if(data10.chooseParam !== undefined){
let data14 = data10.chooseParam;
if(data14 && typeof data14 == "object" && !Array.isArray(data14)){
for(const key8 in data14){
const _errs38 = errors;
if(typeof key8 === "string"){
if(!pattern2.test(key8)){
const err30 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key8};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
var valid11 = _errs38 === errors;
if(!valid11){
const err31 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/propertyNames",keyword:"propertyNames",params:{propertyName: key8},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
for(const key9 in data14){
let data15 = data14[key9];
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
for(const key10 in data15){
const _errs42 = errors;
if(typeof key10 === "string"){
if(!pattern2.test(key10)){
const err32 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/additionalProperties/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key10};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
var valid13 = _errs42 === errors;
if(!valid13){
const err33 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/additionalProperties/propertyNames",keyword:"propertyNames",params:{propertyName: key10},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
for(const key11 in data15){
let data16 = data15[key11];
if(((typeof data16 !== "string") && (!(typeof data16 == "number"))) && (typeof data16 !== "boolean")){
const err34 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/" + key11.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/additionalProperties/additionalProperties/type",keyword:"type",params:{type: schema15.properties.behaviors.additionalProperties.properties.chooseParam.additionalProperties.additionalProperties.type},message:"must be string,number,boolean"};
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
const err35 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err36 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
}
if(data10.goals !== undefined){
let data17 = data10.goals;
if(Array.isArray(data17)){
const len1 = data17.length;
for(let i2=0; i2<len1; i2++){
let data18 = data17[i2];
if(data18 && typeof data18 == "object" && !Array.isArray(data18)){
if(data18.name === undefined){
const err37 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/required",keyword:"required",params:{missingProperty: "name"},message:"must have required property '"+"name"+"'"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
if(data18.when === undefined){
const err38 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/required",keyword:"required",params:{missingProperty: "when"},message:"must have required property '"+"when"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
if(data18.scale === undefined){
const err39 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/required",keyword:"required",params:{missingProperty: "scale"},message:"must have required property '"+"scale"+"'"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
for(const key12 in data18){
if(!(((key12 === "name") || (key12 === "when")) || (key12 === "scale"))){
const err40 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data18.name !== undefined){
if(typeof data18.name !== "string"){
const err41 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/name",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/name/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data18.when !== undefined){
let data20 = data18.when;
if(((typeof data20 !== "string") && (!(typeof data20 == "number"))) && (typeof data20 !== "boolean")){
const err42 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/when",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/when/type",keyword:"type",params:{type: schema15.properties.behaviors.additionalProperties.properties.goals.items.properties.when.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
if(data18.scale !== undefined){
let data21 = data18.scale;
if(data21 && typeof data21 == "object" && !Array.isArray(data21)){
for(const key13 in data21){
const _errs57 = errors;
if(typeof key13 === "string"){
if(!pattern2.test(key13)){
const err43 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key13};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
var valid18 = _errs57 === errors;
if(!valid18){
const err44 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/propertyNames",keyword:"propertyNames",params:{propertyName: key13},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
for(const key14 in data21){
if(!(typeof data21[key14] == "number")){
const err45 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale/" + key14.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/additionalProperties/type",keyword:"type",params:{type: "number"},message:"must be number"};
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
const err46 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err47 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2,schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err48 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
}
else {
const err49 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/behaviors/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err50 = {instancePath:instancePath+"/behaviors",schemaPath:"#/properties/behaviors/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
}
else {
const err51 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
validate18.errors = vErrors;
return errors === 0;
}

export const map = validate19;
const schema16 = {"type":"object","additionalProperties":false,"properties":{"format":{"const":3},"map":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"legend":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^.$"},"additionalProperties":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"}}},"rows":{"type":"array","minItems":1,"items":{"type":"string","minLength":1}},"cells":{"type":"array","items":{"type":"object","required":["at"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"properties":{"at":{"type":"array","items":{"type":"integer"},"minItems":2,"maxItems":2}}}},"places":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"array","items":{"type":"number"},"minItems":2,"maxItems":2},"size":{"type":"array","items":{"type":"number","exclusiveMinimum":0},"minItems":2,"maxItems":2}},"required":["at"]}}},"required":["format","map","ruleset"]};
const pattern66 = new RegExp("^.$", "u");

function validate19(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(!(func2.call(schema16.properties, key0))){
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
if(3 !== data.format){
const err4 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 3},message:"must be equal to constant"};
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
if(!pattern66.test(key3)){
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
if(typeof data12 === "string"){
if(func4(data12) < 1){
const err30 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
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
const err31 = {instancePath:instancePath+"/rows/" + i0,schemaPath:"#/properties/rows/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
else {
const err32 = {instancePath:instancePath+"/rows",schemaPath:"#/properties/rows/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
if(data.cells !== undefined){
let data13 = data.cells;
if(Array.isArray(data13)){
const len1 = data13.length;
for(let i1=0; i1<len1; i1++){
let data14 = data13[i1];
if(data14 && typeof data14 == "object" && !Array.isArray(data14)){
if(data14.at === undefined){
const err33 = {instancePath:instancePath+"/cells/" + i1,schemaPath:"#/properties/cells/items/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
for(const key6 in data14){
const _errs36 = errors;
if(typeof key6 === "string"){
if(!pattern2.test(key6)){
const err34 = {instancePath:instancePath+"/cells/" + i1,schemaPath:"#/properties/cells/items/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key6};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
var valid10 = _errs36 === errors;
if(!valid10){
const err35 = {instancePath:instancePath+"/cells/" + i1,schemaPath:"#/properties/cells/items/propertyNames",keyword:"propertyNames",params:{propertyName: key6},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
if(data14.at !== undefined){
let data15 = data14.at;
if(Array.isArray(data15)){
if(data15.length > 2){
const err36 = {instancePath:instancePath+"/cells/" + i1+"/at",schemaPath:"#/properties/cells/items/properties/at/maxItems",keyword:"maxItems",params:{limit: 2},message:"must NOT have more than 2 items"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
if(data15.length < 2){
const err37 = {instancePath:instancePath+"/cells/" + i1+"/at",schemaPath:"#/properties/cells/items/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
const len2 = data15.length;
for(let i2=0; i2<len2; i2++){
let data16 = data15[i2];
if(!((typeof data16 == "number") && (!(data16 % 1) && !isNaN(data16)))){
const err38 = {instancePath:instancePath+"/cells/" + i1+"/at/" + i2,schemaPath:"#/properties/cells/items/properties/at/items/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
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
const err39 = {instancePath:instancePath+"/cells/" + i1+"/at",schemaPath:"#/properties/cells/items/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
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
const err40 = {instancePath:instancePath+"/cells/" + i1,schemaPath:"#/properties/cells/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err41 = {instancePath:instancePath+"/cells",schemaPath:"#/properties/cells/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data.places !== undefined){
let data17 = data.places;
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
for(const key7 in data17){
const _errs43 = errors;
if(typeof key7 === "string"){
if(!pattern2.test(key7)){
const err42 = {instancePath:instancePath+"/places",schemaPath:"#/properties/places/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key7};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
var valid14 = _errs43 === errors;
if(!valid14){
const err43 = {instancePath:instancePath+"/places",schemaPath:"#/properties/places/propertyNames",keyword:"propertyNames",params:{propertyName: key7},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
for(const key8 in data17){
let data18 = data17[key8];
if(data18 && typeof data18 == "object" && !Array.isArray(data18)){
if(data18.at === undefined){
const err44 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/places/additionalProperties/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
for(const key9 in data18){
if(!((key9 === "at") || (key9 === "size"))){
const err45 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/places/additionalProperties/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
if(data18.at !== undefined){
let data19 = data18.at;
if(Array.isArray(data19)){
if(data19.length > 2){
const err46 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/places/additionalProperties/properties/at/maxItems",keyword:"maxItems",params:{limit: 2},message:"must NOT have more than 2 items"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
if(data19.length < 2){
const err47 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/places/additionalProperties/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
const len3 = data19.length;
for(let i3=0; i3<len3; i3++){
if(!(typeof data19[i3] == "number")){
const err48 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at/" + i3,schemaPath:"#/properties/places/additionalProperties/properties/at/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
}
else {
const err49 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/places/additionalProperties/properties/at/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
if(data18.size !== undefined){
let data21 = data18.size;
if(Array.isArray(data21)){
if(data21.length > 2){
const err50 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/places/additionalProperties/properties/size/maxItems",keyword:"maxItems",params:{limit: 2},message:"must NOT have more than 2 items"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
if(data21.length < 2){
const err51 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/places/additionalProperties/properties/size/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
const len4 = data21.length;
for(let i4=0; i4<len4; i4++){
let data22 = data21[i4];
if(typeof data22 == "number"){
if(data22 <= 0 || isNaN(data22)){
const err52 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i4,schemaPath:"#/properties/places/additionalProperties/properties/size/items/exclusiveMinimum",keyword:"exclusiveMinimum",params:{comparison: ">", limit: 0},message:"must be > 0"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
else {
const err53 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i4,schemaPath:"#/properties/places/additionalProperties/properties/size/items/type",keyword:"type",params:{type: "number"},message:"must be number"};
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
const err54 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/places/additionalProperties/properties/size/type",keyword:"type",params:{type: "array"},message:"must be array"};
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
const err55 = {instancePath:instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/places/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
}
}
else {
const err56 = {instancePath:instancePath+"/places",schemaPath:"#/properties/places/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err57 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
validate19.errors = vErrors;
return errors === 0;
}

export const scenario = validate20;
const schema17 = {"type":"object","additionalProperties":false,"properties":{"format":{"const":3},"scenario":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"seats":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"behavior":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"referee":{"type":"boolean"}},"required":[]}},"map":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"space":{"type":"object","additionalProperties":false,"properties":{"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"cells":{"type":"array","items":{"type":"object","required":["at"],"propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"properties":{"at":{"type":"array","items":{"type":"integer"},"minItems":2,"maxItems":2}}}},"places":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"array","items":{"type":"number"},"minItems":2,"maxItems":2},"size":{"type":"array","items":{"type":"number","exclusiveMinimum":0},"minItems":2,"maxItems":2}},"required":["at"]}}},"required":["width","height"]},"game":{"type":"object"},"entities":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[A-Za-z][A-Za-z0-9_-]*$"},"kind":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"fields":{"type":"object"}},"required":["kind"]}},"links":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"rel":{"type":"string","pattern":"^[a-z][A-Za-z0-9_]*$"},"from":{"type":"string"},"to":{"type":"string"}},"required":["rel","from","to"]}},"end":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"string","minLength":1},"immediate":{"type":"boolean"},"when":{"type":["string","number","boolean"]},"outcome":{"type":"object","propertyNames":{"pattern":"^[a-z][A-Za-z0-9_]*$"},"additionalProperties":{"type":["string","number","boolean"]}}},"required":["when","outcome"]}},"limits":{"type":"object","additionalProperties":false,"properties":{"maxDecisions":{"type":"integer","minimum":1},"maxCheckpoints":{"anyOf":[{"type":"integer","minimum":1},{"type":"object","minProperties":1,"propertyNames":{"minLength":1},"additionalProperties":{"type":"integer","minimum":1}}]}},"required":[]}},"required":["format","scenario","ruleset","seats"]};
const pattern76 = new RegExp("^[A-Za-z][A-Za-z0-9_-]*$", "u");

function validate20(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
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
if(!(func2.call(schema17.properties, key0))){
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
if(3 !== data.format){
const err5 = {instancePath:instancePath+"/format",schemaPath:"#/properties/format/const",keyword:"const",params:{allowedValue: 3},message:"must be equal to constant"};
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
let data9 = data8.behavior;
if(typeof data9 === "string"){
if(!pattern2.test(data9)){
const err22 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/behavior",schemaPath:"#/properties/seats/additionalProperties/properties/behavior/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
else {
const err23 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/behavior",schemaPath:"#/properties/seats/additionalProperties/properties/behavior/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
if(data8.referee !== undefined){
if(typeof data8.referee !== "boolean"){
const err24 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/referee",schemaPath:"#/properties/seats/additionalProperties/properties/referee/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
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
const err25 = {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/seats/additionalProperties/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
}
else {
const err26 = {instancePath:instancePath+"/seats",schemaPath:"#/properties/seats/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
if(data.map !== undefined){
let data11 = data.map;
if(typeof data11 === "string"){
if(!pattern0.test(data11)){
const err27 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]*$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\""};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
else {
const err28 = {instancePath:instancePath+"/map",schemaPath:"#/properties/map/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
if(data.space !== undefined){
let data12 = data.space;
if(data12 && typeof data12 == "object" && !Array.isArray(data12)){
if(data12.width === undefined){
const err29 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "width"},message:"must have required property '"+"width"+"'"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
if(data12.height === undefined){
const err30 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/required",keyword:"required",params:{missingProperty: "height"},message:"must have required property '"+"height"+"'"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
for(const key6 in data12){
if(!((((key6 === "width") || (key6 === "height")) || (key6 === "cells")) || (key6 === "places"))){
const err31 = {instancePath:instancePath+"/space",schemaPath:"#/properties/space/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
if(data12.width !== undefined){
let data13 = data12.width;
if(!((typeof data13 == "number") && (!(data13 % 1) && !isNaN(data13)))){
const err32 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
if(typeof data13 == "number"){
if(data13 < 1 || isNaN(data13)){
const err33 = {instancePath:instancePath+"/space/width",schemaPath:"#/properties/space/properties/width/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
if(data12.height !== undefined){
let data14 = data12.height;
if(!((typeof data14 == "number") && (!(data14 % 1) && !isNaN(data14)))){
const err34 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
if(typeof data14 == "number"){
if(data14 < 1 || isNaN(data14)){
const err35 = {instancePath:instancePath+"/space/height",schemaPath:"#/properties/space/properties/height/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
let data15 = data12.cells;
if(Array.isArray(data15)){
const len0 = data15.length;
for(let i0=0; i0<len0; i0++){
let data16 = data15[i0];
if(data16 && typeof data16 == "object" && !Array.isArray(data16)){
if(data16.at === undefined){
const err36 = {instancePath:instancePath+"/space/cells/" + i0,schemaPath:"#/properties/space/properties/cells/items/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
for(const key7 in data16){
const _errs41 = errors;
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
var valid9 = _errs41 === errors;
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
if(data16.at !== undefined){
let data17 = data16.at;
if(Array.isArray(data17)){
if(data17.length > 2){
const err39 = {instancePath:instancePath+"/space/cells/" + i0+"/at",schemaPath:"#/properties/space/properties/cells/items/properties/at/maxItems",keyword:"maxItems",params:{limit: 2},message:"must NOT have more than 2 items"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
if(data17.length < 2){
const err40 = {instancePath:instancePath+"/space/cells/" + i0+"/at",schemaPath:"#/properties/space/properties/cells/items/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
const len1 = data17.length;
for(let i1=0; i1<len1; i1++){
let data18 = data17[i1];
if(!((typeof data18 == "number") && (!(data18 % 1) && !isNaN(data18)))){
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
let data19 = data12.places;
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
for(const key8 in data19){
const _errs48 = errors;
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
var valid13 = _errs48 === errors;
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
for(const key9 in data19){
let data20 = data19[key9];
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
if(data20.at === undefined){
const err47 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/space/properties/places/additionalProperties/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
for(const key10 in data20){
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
if(data20.at !== undefined){
let data21 = data20.at;
if(Array.isArray(data21)){
if(data21.length > 2){
const err49 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/maxItems",keyword:"maxItems",params:{limit: 2},message:"must NOT have more than 2 items"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
if(data21.length < 2){
const err50 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/at/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
const len2 = data21.length;
for(let i2=0; i2<len2; i2++){
if(!(typeof data21[i2] == "number")){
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
if(data20.size !== undefined){
let data23 = data20.size;
if(Array.isArray(data23)){
if(data23.length > 2){
const err53 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/maxItems",keyword:"maxItems",params:{limit: 2},message:"must NOT have more than 2 items"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
if(data23.length < 2){
const err54 = {instancePath:instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size",schemaPath:"#/properties/space/properties/places/additionalProperties/properties/size/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
const len3 = data23.length;
for(let i3=0; i3<len3; i3++){
let data24 = data23[i3];
if(typeof data24 == "number"){
if(data24 <= 0 || isNaN(data24)){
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
let data25 = data.game;
if(!(data25 && typeof data25 == "object" && !Array.isArray(data25))){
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
let data26 = data.entities;
if(Array.isArray(data26)){
const len4 = data26.length;
for(let i4=0; i4<len4; i4++){
let data27 = data26[i4];
if(data27 && typeof data27 == "object" && !Array.isArray(data27)){
if(data27.kind === undefined){
const err62 = {instancePath:instancePath+"/entities/" + i4,schemaPath:"#/properties/entities/items/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
for(const key11 in data27){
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
if(data27.id !== undefined){
let data28 = data27.id;
if(typeof data28 === "string"){
if(!pattern76.test(data28)){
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
if(data27.kind !== undefined){
let data29 = data27.kind;
if(typeof data29 === "string"){
if(!pattern2.test(data29)){
const err66 = {instancePath:instancePath+"/entities/" + i4+"/kind",schemaPath:"#/properties/entities/items/properties/kind/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
}
else {
const err67 = {instancePath:instancePath+"/entities/" + i4+"/kind",schemaPath:"#/properties/entities/items/properties/kind/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
}
if(data27.fields !== undefined){
let data30 = data27.fields;
if(!(data30 && typeof data30 == "object" && !Array.isArray(data30))){
const err68 = {instancePath:instancePath+"/entities/" + i4+"/fields",schemaPath:"#/properties/entities/items/properties/fields/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
else {
const err69 = {instancePath:instancePath+"/entities/" + i4,schemaPath:"#/properties/entities/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err70 = {instancePath:instancePath+"/entities",schemaPath:"#/properties/entities/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
if(data.links !== undefined){
let data31 = data.links;
if(Array.isArray(data31)){
const len5 = data31.length;
for(let i5=0; i5<len5; i5++){
let data32 = data31[i5];
if(data32 && typeof data32 == "object" && !Array.isArray(data32)){
if(data32.rel === undefined){
const err71 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/required",keyword:"required",params:{missingProperty: "rel"},message:"must have required property '"+"rel"+"'"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
if(data32.from === undefined){
const err72 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
if(data32.to === undefined){
const err73 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
for(const key12 in data32){
if(!(((key12 === "rel") || (key12 === "from")) || (key12 === "to"))){
const err74 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err74];
}
else {
vErrors.push(err74);
}
errors++;
}
}
if(data32.rel !== undefined){
let data33 = data32.rel;
if(typeof data33 === "string"){
if(!pattern2.test(data33)){
const err75 = {instancePath:instancePath+"/links/" + i5+"/rel",schemaPath:"#/properties/links/items/properties/rel/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\""};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
}
else {
const err76 = {instancePath:instancePath+"/links/" + i5+"/rel",schemaPath:"#/properties/links/items/properties/rel/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
}
if(data32.from !== undefined){
if(typeof data32.from !== "string"){
const err77 = {instancePath:instancePath+"/links/" + i5+"/from",schemaPath:"#/properties/links/items/properties/from/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
}
if(data32.to !== undefined){
if(typeof data32.to !== "string"){
const err78 = {instancePath:instancePath+"/links/" + i5+"/to",schemaPath:"#/properties/links/items/properties/to/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
const err79 = {instancePath:instancePath+"/links/" + i5,schemaPath:"#/properties/links/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err80 = {instancePath:instancePath+"/links",schemaPath:"#/properties/links/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
if(data.end !== undefined){
let data36 = data.end;
if(Array.isArray(data36)){
const len6 = data36.length;
for(let i6=0; i6<len6; i6++){
let data37 = data36[i6];
if(data37 && typeof data37 == "object" && !Array.isArray(data37)){
if(data37.when === undefined){
const err81 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/required",keyword:"required",params:{missingProperty: "when"},message:"must have required property '"+"when"+"'"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
if(data37.outcome === undefined){
const err82 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/required",keyword:"required",params:{missingProperty: "outcome"},message:"must have required property '"+"outcome"+"'"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
for(const key13 in data37){
if(!((((key13 === "at") || (key13 === "immediate")) || (key13 === "when")) || (key13 === "outcome"))){
const err83 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key13},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
}
if(data37.at !== undefined){
let data38 = data37.at;
if(typeof data38 === "string"){
if(func4(data38) < 1){
const err84 = {instancePath:instancePath+"/end/" + i6+"/at",schemaPath:"#/properties/end/items/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
}
else {
const err85 = {instancePath:instancePath+"/end/" + i6+"/at",schemaPath:"#/properties/end/items/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
}
if(data37.immediate !== undefined){
if(typeof data37.immediate !== "boolean"){
const err86 = {instancePath:instancePath+"/end/" + i6+"/immediate",schemaPath:"#/properties/end/items/properties/immediate/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
if(data37.when !== undefined){
let data40 = data37.when;
if(((typeof data40 !== "string") && (!(typeof data40 == "number"))) && (typeof data40 !== "boolean")){
const err87 = {instancePath:instancePath+"/end/" + i6+"/when",schemaPath:"#/properties/end/items/properties/when/type",keyword:"type",params:{type: schema17.properties.end.items.properties.when.type},message:"must be string,number,boolean"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
}
if(data37.outcome !== undefined){
let data41 = data37.outcome;
if(data41 && typeof data41 == "object" && !Array.isArray(data41)){
for(const key14 in data41){
const _errs98 = errors;
if(typeof key14 === "string"){
if(!pattern2.test(key14)){
const err88 = {instancePath:instancePath+"/end/" + i6+"/outcome",schemaPath:"#/properties/end/items/properties/outcome/propertyNames/pattern",keyword:"pattern",params:{pattern: "^[a-z][A-Za-z0-9_]*$"},message:"must match pattern \""+"^[a-z][A-Za-z0-9_]*$"+"\"",propertyName:key14};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
}
var valid29 = _errs98 === errors;
if(!valid29){
const err89 = {instancePath:instancePath+"/end/" + i6+"/outcome",schemaPath:"#/properties/end/items/properties/outcome/propertyNames",keyword:"propertyNames",params:{propertyName: key14},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
}
for(const key15 in data41){
let data42 = data41[key15];
if(((typeof data42 !== "string") && (!(typeof data42 == "number"))) && (typeof data42 !== "boolean")){
const err90 = {instancePath:instancePath+"/end/" + i6+"/outcome/" + key15.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/end/items/properties/outcome/additionalProperties/type",keyword:"type",params:{type: schema17.properties.end.items.properties.outcome.additionalProperties.type},message:"must be string,number,boolean"};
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
else {
const err91 = {instancePath:instancePath+"/end/" + i6+"/outcome",schemaPath:"#/properties/end/items/properties/outcome/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
}
}
else {
const err92 = {instancePath:instancePath+"/end/" + i6,schemaPath:"#/properties/end/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
}
else {
const err93 = {instancePath:instancePath+"/end",schemaPath:"#/properties/end/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
}
if(data.limits !== undefined){
let data43 = data.limits;
if(data43 && typeof data43 == "object" && !Array.isArray(data43)){
for(const key16 in data43){
if(!((key16 === "maxDecisions") || (key16 === "maxCheckpoints"))){
const err94 = {instancePath:instancePath+"/limits",schemaPath:"#/properties/limits/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key16},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
}
if(data43.maxDecisions !== undefined){
let data44 = data43.maxDecisions;
if(!((typeof data44 == "number") && (!(data44 % 1) && !isNaN(data44)))){
const err95 = {instancePath:instancePath+"/limits/maxDecisions",schemaPath:"#/properties/limits/properties/maxDecisions/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
if(typeof data44 == "number"){
if(data44 < 1 || isNaN(data44)){
const err96 = {instancePath:instancePath+"/limits/maxDecisions",schemaPath:"#/properties/limits/properties/maxDecisions/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
}
}
if(data43.maxCheckpoints !== undefined){
let data45 = data43.maxCheckpoints;
const _errs108 = errors;
let valid32 = false;
const _errs109 = errors;
if(!((typeof data45 == "number") && (!(data45 % 1) && !isNaN(data45)))){
const err97 = {instancePath:instancePath+"/limits/maxCheckpoints",schemaPath:"#/properties/limits/properties/maxCheckpoints/anyOf/0/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
if(typeof data45 == "number"){
if(data45 < 1 || isNaN(data45)){
const err98 = {instancePath:instancePath+"/limits/maxCheckpoints",schemaPath:"#/properties/limits/properties/maxCheckpoints/anyOf/0/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
var _valid0 = _errs109 === errors;
valid32 = valid32 || _valid0;
if(!valid32){
const _errs111 = errors;
if(data45 && typeof data45 == "object" && !Array.isArray(data45)){
if(Object.keys(data45).length < 1){
const err99 = {instancePath:instancePath+"/limits/maxCheckpoints",schemaPath:"#/properties/limits/properties/maxCheckpoints/anyOf/1/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
for(const key17 in data45){
const _errs113 = errors;
if(typeof key17 === "string"){
if(func4(key17) < 1){
const err100 = {instancePath:instancePath+"/limits/maxCheckpoints",schemaPath:"#/properties/limits/properties/maxCheckpoints/anyOf/1/propertyNames/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters",propertyName:key17};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
}
var valid33 = _errs113 === errors;
if(!valid33){
const err101 = {instancePath:instancePath+"/limits/maxCheckpoints",schemaPath:"#/properties/limits/properties/maxCheckpoints/anyOf/1/propertyNames",keyword:"propertyNames",params:{propertyName: key17},message:"property name must be valid"};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
}
for(const key18 in data45){
let data46 = data45[key18];
if(!((typeof data46 == "number") && (!(data46 % 1) && !isNaN(data46)))){
const err102 = {instancePath:instancePath+"/limits/maxCheckpoints/" + key18.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/limits/properties/maxCheckpoints/anyOf/1/additionalProperties/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
if(typeof data46 == "number"){
if(data46 < 1 || isNaN(data46)){
const err103 = {instancePath:instancePath+"/limits/maxCheckpoints/" + key18.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/properties/limits/properties/maxCheckpoints/anyOf/1/additionalProperties/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
else {
const err104 = {instancePath:instancePath+"/limits/maxCheckpoints",schemaPath:"#/properties/limits/properties/maxCheckpoints/anyOf/1/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
var _valid0 = _errs111 === errors;
valid32 = valid32 || _valid0;
}
if(!valid32){
const err105 = {instancePath:instancePath+"/limits/maxCheckpoints",schemaPath:"#/properties/limits/properties/maxCheckpoints/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
else {
errors = _errs108;
if(vErrors !== null){
if(_errs108){
vErrors.length = _errs108;
}
else {
vErrors = null;
}
}
}
}
}
else {
const err106 = {instancePath:instancePath+"/limits",schemaPath:"#/properties/limits/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
}
}
else {
const err107 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
validate20.errors = vErrors;
return errors === 0;
}
