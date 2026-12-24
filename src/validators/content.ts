// @ts-nocheck
// Generated from src/schemas.ts by scripts/validators.ts — do not edit by hand.
// Run `npm run validators` to regenerate after changing a schema.

function fail(errors, instancePath, schemaPath, keyword, params, message, propertyName) {
  const error = { instancePath, schemaPath, keyword, params, message };
  if (propertyName !== undefined) error.propertyName = propertyName;
  if (errors === null) return [error];
  errors.push(error);
  return errors;
}

const namePattern0 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[a-z][A-Za-z0-9_]*$";
const namePattern1 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[A-Za-z][A-Za-z0-9_-]*$";

"use strict";
export const content = validate21;
const schema6 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","content","ruleset","entries"],"properties":{"format":{"const":4},"content":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"extensions":{"type":"array","items":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"uniqueItems":true},"entries":{"type":"object","propertyNames":{"pattern":namePattern1},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"kind":{"$ref":"#/$defs/name"},"fields":{"type":"object"},"links":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"to":{"type":"string"}},"required":["rel","to"]}}},"required":["kind"]}}}};
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern4 = new RegExp(namePattern1, "u");
const schema7 = {"type":"string","pattern":namePattern0};
const pattern5 = new RegExp(namePattern0, "u");

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(typeof data === "string"){
if(!pattern5.test(data)){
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


function validate21(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "format"}, "must have required property '"+"format"+"'");
errors++;
}
if(data.content === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "content"}, "must have required property '"+"content"+"'");
errors++;
}
if(data.ruleset === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "ruleset"}, "must have required property '"+"ruleset"+"'");
errors++;
}
if(data.entries === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "entries"}, "must have required property '"+"entries"+"'");
errors++;
}
for(const key0 in data){
if(!(((((key0 === "format") || (key0 === "content")) || (key0 === "ruleset")) || (key0 === "extensions")) || (key0 === "entries"))){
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
if(data.content !== undefined){
let data1 = data.content;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
vErrors = fail(vErrors, instancePath+"/content", "#/properties/content/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data1.version === undefined){
vErrors = fail(vErrors, instancePath+"/content", "#/properties/content/required", "required", {missingProperty: "version"}, "must have required property '"+"version"+"'");
errors++;
}
for(const key1 in data1){
if(!(((key1 === "id") || (key1 === "version")) || (key1 === "title"))){
vErrors = fail(vErrors, instancePath+"/content", "#/properties/content/additionalProperties", "additionalProperties", {additionalProperty: key1}, "must NOT have additional properties");
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
vErrors = fail(vErrors, instancePath+"/content/id", "#/properties/content/properties/id/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/content/id", "#/properties/content/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data1.version !== undefined){
let data3 = data1.version;
if(typeof data3 === "string"){
if(!pattern1.test(data3)){
vErrors = fail(vErrors, instancePath+"/content/version", "#/properties/content/properties/version/pattern", "pattern", {pattern: "^\\d+\\.\\d+\\.\\d+$"}, "must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/content/version", "#/properties/content/properties/version/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
vErrors = fail(vErrors, instancePath+"/content/title", "#/properties/content/properties/title/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/content", "#/properties/content/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.ruleset !== undefined){
let data5 = data.ruleset;
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
if(data5.id === undefined){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data5.version === undefined){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/required", "required", {missingProperty: "version"}, "must have required property '"+"version"+"'");
errors++;
}
for(const key2 in data5){
if(!((key2 === "id") || (key2 === "version"))){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/additionalProperties", "additionalProperties", {additionalProperty: key2}, "must NOT have additional properties");
errors++;
}
}
if(data5.id !== undefined){
if(typeof data5.id !== "string"){
vErrors = fail(vErrors, instancePath+"/ruleset/id", "#/properties/ruleset/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data5.version !== undefined){
let data7 = data5.version;
if(typeof data7 === "string"){
if(!pattern1.test(data7)){
vErrors = fail(vErrors, instancePath+"/ruleset/version", "#/properties/ruleset/properties/version/pattern", "pattern", {pattern: "^\\d+\\.\\d+\\.\\d+$"}, "must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/ruleset/version", "#/properties/ruleset/properties/version/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.extensions !== undefined){
let data8 = data.extensions;
if(Array.isArray(data8)){
const len0 = data8.length;
for(let i0=0; i0<len0; i0++){
let data9 = data8[i0];
if(typeof data9 === "string"){
if(!pattern0.test(data9)){
vErrors = fail(vErrors, instancePath+"/extensions/" + i0, "#/properties/extensions/items/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/extensions/" + i0, "#/properties/extensions/items/type", "type", {type: "string"}, "must be string");
errors++;
}
}
let i1 = data8.length;
let j0;
if(i1 > 1){
const indices0 = {};
for(;i1--;){
let item0 = data8[i1];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j0 = indices0[item0];
vErrors = fail(vErrors, instancePath+"/extensions", "#/properties/extensions/uniqueItems", "uniqueItems", {i: i1, j: j0}, "must NOT have duplicate items (items ## "+j0+" and "+i1+" are identical)");
errors++;
break;
}
indices0[item0] = i1;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/extensions", "#/properties/extensions/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.entries !== undefined){
let data10 = data.entries;
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
for(const key3 in data10){
const _errs25 = errors;
if(typeof key3 === "string"){
if(!pattern4.test(key3)){
vErrors = fail(vErrors, instancePath+"/entries", "#/properties/entries/propertyNames/pattern", "pattern", {pattern: namePattern1}, "must match pattern \""+namePattern1+"\"", key3);
errors++;
}
}
var valid6 = _errs25 === errors;
if(!valid6){
vErrors = fail(vErrors, instancePath+"/entries", "#/properties/entries/propertyNames", "propertyNames", {propertyName: key3}, "property name must be valid");
errors++;
}
}
for(const key4 in data10){
let data11 = data10[key4];
if(data11 && typeof data11 == "object" && !Array.isArray(data11)){
if(data11.kind === undefined){
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/entries/additionalProperties/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
for(const key5 in data11){
if(!(((key5 === "kind") || (key5 === "fields")) || (key5 === "links"))){
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/entries/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key5}, "must NOT have additional properties");
errors++;
}
}
if(data11.kind !== undefined){
if(!(validate22(data11.kind, {instancePath:instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/kind",parentData:data11,parentDataProperty:"kind",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data11.fields !== undefined){
let data13 = data11.fields;
if(!(data13 && typeof data13 == "object" && !Array.isArray(data13))){
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/fields", "#/properties/entries/additionalProperties/properties/fields/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data11.links !== undefined){
let data14 = data11.links;
if(Array.isArray(data14)){
const len1 = data14.length;
for(let i2=0; i2<len1; i2++){
let data15 = data14[i2];
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
if(data15.rel === undefined){
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i2, "#/properties/entries/additionalProperties/properties/links/items/required", "required", {missingProperty: "rel"}, "must have required property '"+"rel"+"'");
errors++;
}
if(data15.to === undefined){
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i2, "#/properties/entries/additionalProperties/properties/links/items/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
for(const key6 in data15){
if(!((key6 === "rel") || (key6 === "to"))){
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i2, "#/properties/entries/additionalProperties/properties/links/items/additionalProperties", "additionalProperties", {additionalProperty: key6}, "must NOT have additional properties");
errors++;
}
}
if(data15.rel !== undefined){
if(!(validate22(data15.rel, {instancePath:instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i2+"/rel",parentData:data15,parentDataProperty:"rel",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data15.to !== undefined){
if(typeof data15.to !== "string"){
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i2+"/to", "#/properties/entries/additionalProperties/properties/links/items/properties/to/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/links/" + i2, "#/properties/entries/additionalProperties/properties/links/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/links", "#/properties/entries/additionalProperties/properties/links/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entries/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/entries/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entries", "#/properties/entries/type", "type", {type: "object"}, "must be object");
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
