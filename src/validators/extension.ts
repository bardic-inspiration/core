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

"use strict";
export const extension = validate21;
const schema6 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","extension","extends"],"properties":{"format":{"const":4},"extension":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"title":{"type":"string"}},"required":["id","version"]},"extends":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"uses":{"type":["object","array"]},"seats":{"type":["object","array"]},"enums":{"type":["object","array"]},"tables":{"type":["object","array"]},"functions":{"type":["object","array"]},"space":{"type":["object","array"]},"globals":{"type":["object","array"]},"kinds":{"type":["object","array"]},"relations":{"type":["object","array"]},"signals":{"type":["object","array"]},"reactions":{"type":["object","array"]},"procedures":{"type":["object","array"]},"intents":{"type":["object","array"]},"menus":{"type":["object","array"]},"flow":{"type":["object","array"]},"reports":{"type":["object","array"]}}};
const func2 = Object.prototype.hasOwnProperty;
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");

function validate21(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "format"}, "must have required property '"+"format"+"'");
errors++;
}
if(data.extension === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "extension"}, "must have required property '"+"extension"+"'");
errors++;
}
if(data.extends === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "extends"}, "must have required property '"+"extends"+"'");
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
if(data.extension !== undefined){
let data1 = data.extension;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
vErrors = fail(vErrors, instancePath+"/extension", "#/properties/extension/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data1.version === undefined){
vErrors = fail(vErrors, instancePath+"/extension", "#/properties/extension/required", "required", {missingProperty: "version"}, "must have required property '"+"version"+"'");
errors++;
}
for(const key1 in data1){
if(!(((key1 === "id") || (key1 === "version")) || (key1 === "title"))){
vErrors = fail(vErrors, instancePath+"/extension", "#/properties/extension/additionalProperties", "additionalProperties", {additionalProperty: key1}, "must NOT have additional properties");
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
vErrors = fail(vErrors, instancePath+"/extension/id", "#/properties/extension/properties/id/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/extension/id", "#/properties/extension/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data1.version !== undefined){
let data3 = data1.version;
if(typeof data3 === "string"){
if(!pattern1.test(data3)){
vErrors = fail(vErrors, instancePath+"/extension/version", "#/properties/extension/properties/version/pattern", "pattern", {pattern: "^\\d+\\.\\d+\\.\\d+$"}, "must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/extension/version", "#/properties/extension/properties/version/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
vErrors = fail(vErrors, instancePath+"/extension/title", "#/properties/extension/properties/title/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/extension", "#/properties/extension/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.extends !== undefined){
let data5 = data.extends;
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
if(data5.id === undefined){
vErrors = fail(vErrors, instancePath+"/extends", "#/properties/extends/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data5.version === undefined){
vErrors = fail(vErrors, instancePath+"/extends", "#/properties/extends/required", "required", {missingProperty: "version"}, "must have required property '"+"version"+"'");
errors++;
}
for(const key2 in data5){
if(!((key2 === "id") || (key2 === "version"))){
vErrors = fail(vErrors, instancePath+"/extends", "#/properties/extends/additionalProperties", "additionalProperties", {additionalProperty: key2}, "must NOT have additional properties");
errors++;
}
}
if(data5.id !== undefined){
if(typeof data5.id !== "string"){
vErrors = fail(vErrors, instancePath+"/extends/id", "#/properties/extends/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data5.version !== undefined){
let data7 = data5.version;
if(typeof data7 === "string"){
if(!pattern1.test(data7)){
vErrors = fail(vErrors, instancePath+"/extends/version", "#/properties/extends/properties/version/pattern", "pattern", {pattern: "^\\d+\\.\\d+\\.\\d+$"}, "must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/extends/version", "#/properties/extends/properties/version/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/extends", "#/properties/extends/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.uses !== undefined){
let data8 = data.uses;
if(!data8 || typeof data8 != "object"){
vErrors = fail(vErrors, instancePath+"/uses", "#/properties/uses/type", "type", {type: schema6.properties.uses.type}, "must be object,array");
errors++;
}
}
if(data.seats !== undefined){
let data9 = data.seats;
if(!data9 || typeof data9 != "object"){
vErrors = fail(vErrors, instancePath+"/seats", "#/properties/seats/type", "type", {type: schema6.properties.seats.type}, "must be object,array");
errors++;
}
}
if(data.enums !== undefined){
let data10 = data.enums;
if(!data10 || typeof data10 != "object"){
vErrors = fail(vErrors, instancePath+"/enums", "#/properties/enums/type", "type", {type: schema6.properties.enums.type}, "must be object,array");
errors++;
}
}
if(data.tables !== undefined){
let data11 = data.tables;
if(!data11 || typeof data11 != "object"){
vErrors = fail(vErrors, instancePath+"/tables", "#/properties/tables/type", "type", {type: schema6.properties.tables.type}, "must be object,array");
errors++;
}
}
if(data.functions !== undefined){
let data12 = data.functions;
if(!data12 || typeof data12 != "object"){
vErrors = fail(vErrors, instancePath+"/functions", "#/properties/functions/type", "type", {type: schema6.properties.functions.type}, "must be object,array");
errors++;
}
}
if(data.space !== undefined){
let data13 = data.space;
if(!data13 || typeof data13 != "object"){
vErrors = fail(vErrors, instancePath+"/space", "#/properties/space/type", "type", {type: schema6.properties.space.type}, "must be object,array");
errors++;
}
}
if(data.globals !== undefined){
let data14 = data.globals;
if(!data14 || typeof data14 != "object"){
vErrors = fail(vErrors, instancePath+"/globals", "#/properties/globals/type", "type", {type: schema6.properties.globals.type}, "must be object,array");
errors++;
}
}
if(data.kinds !== undefined){
let data15 = data.kinds;
if(!data15 || typeof data15 != "object"){
vErrors = fail(vErrors, instancePath+"/kinds", "#/properties/kinds/type", "type", {type: schema6.properties.kinds.type}, "must be object,array");
errors++;
}
}
if(data.relations !== undefined){
let data16 = data.relations;
if(!data16 || typeof data16 != "object"){
vErrors = fail(vErrors, instancePath+"/relations", "#/properties/relations/type", "type", {type: schema6.properties.relations.type}, "must be object,array");
errors++;
}
}
if(data.signals !== undefined){
let data17 = data.signals;
if(!data17 || typeof data17 != "object"){
vErrors = fail(vErrors, instancePath+"/signals", "#/properties/signals/type", "type", {type: schema6.properties.signals.type}, "must be object,array");
errors++;
}
}
if(data.reactions !== undefined){
let data18 = data.reactions;
if(!data18 || typeof data18 != "object"){
vErrors = fail(vErrors, instancePath+"/reactions", "#/properties/reactions/type", "type", {type: schema6.properties.reactions.type}, "must be object,array");
errors++;
}
}
if(data.procedures !== undefined){
let data19 = data.procedures;
if(!data19 || typeof data19 != "object"){
vErrors = fail(vErrors, instancePath+"/procedures", "#/properties/procedures/type", "type", {type: schema6.properties.procedures.type}, "must be object,array");
errors++;
}
}
if(data.intents !== undefined){
let data20 = data.intents;
if(!data20 || typeof data20 != "object"){
vErrors = fail(vErrors, instancePath+"/intents", "#/properties/intents/type", "type", {type: schema6.properties.intents.type}, "must be object,array");
errors++;
}
}
if(data.menus !== undefined){
let data21 = data.menus;
if(!data21 || typeof data21 != "object"){
vErrors = fail(vErrors, instancePath+"/menus", "#/properties/menus/type", "type", {type: schema6.properties.menus.type}, "must be object,array");
errors++;
}
}
if(data.flow !== undefined){
let data22 = data.flow;
if(!data22 || typeof data22 != "object"){
vErrors = fail(vErrors, instancePath+"/flow", "#/properties/flow/type", "type", {type: schema6.properties.flow.type}, "must be object,array");
errors++;
}
}
if(data.reports !== undefined){
let data23 = data.reports;
if(!data23 || typeof data23 != "object"){
vErrors = fail(vErrors, instancePath+"/reports", "#/properties/reports/type", "type", {type: schema6.properties.reports.type}, "must be object,array");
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
