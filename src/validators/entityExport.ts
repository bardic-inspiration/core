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
export const entityExport = validate21;
const schema6 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","export","entities","links","build"],"properties":{"format":{"const":4},"export":{"type":"object","additionalProperties":false,"properties":{"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"extensions":{"type":"array","items":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"uniqueItems":true}},"required":["ruleset","extensions"]},"entities":{"type":"array","minItems":1,"items":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"kind":{"$ref":"#/$defs/name"},"fields":{"type":"object"}},"required":["id","kind","fields"]}},"links":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"type":"string"},"to":{"type":"string"}},"required":["rel","from","to"]}},"build":{"type":"object","additionalProperties":false,"properties":{"steps":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"scenario":{"type":"object"},"log":{"type":"array","items":{"type":"object"}}},"required":["scenario","log"]}}},"required":["steps"]}}};
const pattern0 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern1 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const schema7 = {"type":"string","pattern":namePattern0};
const pattern2 = new RegExp(namePattern0, "u");

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(typeof data === "string"){
if(!pattern2.test(data)){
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
if(data.export === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "export"}, "must have required property '"+"export"+"'");
errors++;
}
if(data.entities === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "entities"}, "must have required property '"+"entities"+"'");
errors++;
}
if(data.links === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "links"}, "must have required property '"+"links"+"'");
errors++;
}
if(data.build === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "build"}, "must have required property '"+"build"+"'");
errors++;
}
for(const key0 in data){
if(!(((((key0 === "format") || (key0 === "export")) || (key0 === "entities")) || (key0 === "links")) || (key0 === "build"))){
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
if(data.export !== undefined){
let data1 = data.export;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.ruleset === undefined){
vErrors = fail(vErrors, instancePath+"/export", "#/properties/export/required", "required", {missingProperty: "ruleset"}, "must have required property '"+"ruleset"+"'");
errors++;
}
if(data1.extensions === undefined){
vErrors = fail(vErrors, instancePath+"/export", "#/properties/export/required", "required", {missingProperty: "extensions"}, "must have required property '"+"extensions"+"'");
errors++;
}
for(const key1 in data1){
if(!((key1 === "ruleset") || (key1 === "extensions"))){
vErrors = fail(vErrors, instancePath+"/export", "#/properties/export/additionalProperties", "additionalProperties", {additionalProperty: key1}, "must NOT have additional properties");
errors++;
}
}
if(data1.ruleset !== undefined){
let data2 = data1.ruleset;
if(data2 && typeof data2 == "object" && !Array.isArray(data2)){
if(data2.id === undefined){
vErrors = fail(vErrors, instancePath+"/export/ruleset", "#/properties/export/properties/ruleset/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data2.version === undefined){
vErrors = fail(vErrors, instancePath+"/export/ruleset", "#/properties/export/properties/ruleset/required", "required", {missingProperty: "version"}, "must have required property '"+"version"+"'");
errors++;
}
for(const key2 in data2){
if(!((key2 === "id") || (key2 === "version"))){
vErrors = fail(vErrors, instancePath+"/export/ruleset", "#/properties/export/properties/ruleset/additionalProperties", "additionalProperties", {additionalProperty: key2}, "must NOT have additional properties");
errors++;
}
}
if(data2.id !== undefined){
if(typeof data2.id !== "string"){
vErrors = fail(vErrors, instancePath+"/export/ruleset/id", "#/properties/export/properties/ruleset/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data2.version !== undefined){
let data4 = data2.version;
if(typeof data4 === "string"){
if(!pattern0.test(data4)){
vErrors = fail(vErrors, instancePath+"/export/ruleset/version", "#/properties/export/properties/ruleset/properties/version/pattern", "pattern", {pattern: "^\\d+\\.\\d+\\.\\d+$"}, "must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/export/ruleset/version", "#/properties/export/properties/ruleset/properties/version/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/export/ruleset", "#/properties/export/properties/ruleset/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data1.extensions !== undefined){
let data5 = data1.extensions;
if(Array.isArray(data5)){
const len0 = data5.length;
for(let i0=0; i0<len0; i0++){
let data6 = data5[i0];
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
vErrors = fail(vErrors, instancePath+"/export/extensions/" + i0, "#/properties/export/properties/extensions/items/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/export/extensions/" + i0, "#/properties/export/properties/extensions/items/type", "type", {type: "string"}, "must be string");
errors++;
}
}
let i1 = data5.length;
let j0;
if(i1 > 1){
const indices0 = {};
for(;i1--;){
let item0 = data5[i1];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j0 = indices0[item0];
vErrors = fail(vErrors, instancePath+"/export/extensions", "#/properties/export/properties/extensions/uniqueItems", "uniqueItems", {i: i1, j: j0}, "must NOT have duplicate items (items ## "+j0+" and "+i1+" are identical)");
errors++;
break;
}
indices0[item0] = i1;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/export/extensions", "#/properties/export/properties/extensions/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/export", "#/properties/export/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.entities !== undefined){
let data7 = data.entities;
if(Array.isArray(data7)){
if(data7.length < 1){
vErrors = fail(vErrors, instancePath+"/entities", "#/properties/entities/minItems", "minItems", {limit: 1}, "must NOT have fewer than 1 items");
errors++;
}
const len1 = data7.length;
for(let i2=0; i2<len1; i2++){
let data8 = data7[i2];
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
if(data8.id === undefined){
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data8.kind === undefined){
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
if(data8.fields === undefined){
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/required", "required", {missingProperty: "fields"}, "must have required property '"+"fields"+"'");
errors++;
}
for(const key3 in data8){
if(!(((key3 === "id") || (key3 === "kind")) || (key3 === "fields"))){
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/additionalProperties", "additionalProperties", {additionalProperty: key3}, "must NOT have additional properties");
errors++;
}
}
if(data8.id !== undefined){
if(typeof data8.id !== "string"){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/id", "#/properties/entities/items/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data8.kind !== undefined){
if(!(validate22(data8.kind, {instancePath:instancePath+"/entities/" + i2+"/kind",parentData:data8,parentDataProperty:"kind",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data8.fields !== undefined){
let data11 = data8.fields;
if(!(data11 && typeof data11 == "object" && !Array.isArray(data11))){
vErrors = fail(vErrors, instancePath+"/entities/" + i2+"/fields", "#/properties/entities/items/properties/fields/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entities/" + i2, "#/properties/entities/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entities", "#/properties/entities/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.links !== undefined){
let data12 = data.links;
if(Array.isArray(data12)){
const len2 = data12.length;
for(let i3=0; i3<len2; i3++){
let data13 = data12[i3];
if(data13 && typeof data13 == "object" && !Array.isArray(data13)){
if(data13.rel === undefined){
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/required", "required", {missingProperty: "rel"}, "must have required property '"+"rel"+"'");
errors++;
}
if(data13.from === undefined){
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/required", "required", {missingProperty: "from"}, "must have required property '"+"from"+"'");
errors++;
}
if(data13.to === undefined){
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
for(const key4 in data13){
if(!(((key4 === "rel") || (key4 === "from")) || (key4 === "to"))){
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/additionalProperties", "additionalProperties", {additionalProperty: key4}, "must NOT have additional properties");
errors++;
}
}
if(data13.rel !== undefined){
if(!(validate22(data13.rel, {instancePath:instancePath+"/links/" + i3+"/rel",parentData:data13,parentDataProperty:"rel",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data13.from !== undefined){
if(typeof data13.from !== "string"){
vErrors = fail(vErrors, instancePath+"/links/" + i3+"/from", "#/properties/links/items/properties/from/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data13.to !== undefined){
if(typeof data13.to !== "string"){
vErrors = fail(vErrors, instancePath+"/links/" + i3+"/to", "#/properties/links/items/properties/to/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/links/" + i3, "#/properties/links/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/links", "#/properties/links/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.build !== undefined){
let data17 = data.build;
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
if(data17.steps === undefined){
vErrors = fail(vErrors, instancePath+"/build", "#/properties/build/required", "required", {missingProperty: "steps"}, "must have required property '"+"steps"+"'");
errors++;
}
for(const key5 in data17){
if(!(key5 === "steps")){
vErrors = fail(vErrors, instancePath+"/build", "#/properties/build/additionalProperties", "additionalProperties", {additionalProperty: key5}, "must NOT have additional properties");
errors++;
}
}
if(data17.steps !== undefined){
let data18 = data17.steps;
if(Array.isArray(data18)){
const len3 = data18.length;
for(let i4=0; i4<len3; i4++){
let data19 = data18[i4];
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
if(data19.scenario === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4, "#/properties/build/properties/steps/items/required", "required", {missingProperty: "scenario"}, "must have required property '"+"scenario"+"'");
errors++;
}
if(data19.log === undefined){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4, "#/properties/build/properties/steps/items/required", "required", {missingProperty: "log"}, "must have required property '"+"log"+"'");
errors++;
}
for(const key6 in data19){
if(!((key6 === "scenario") || (key6 === "log"))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4, "#/properties/build/properties/steps/items/additionalProperties", "additionalProperties", {additionalProperty: key6}, "must NOT have additional properties");
errors++;
}
}
if(data19.scenario !== undefined){
let data20 = data19.scenario;
if(!(data20 && typeof data20 == "object" && !Array.isArray(data20))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/scenario", "#/properties/build/properties/steps/items/properties/scenario/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data19.log !== undefined){
let data21 = data19.log;
if(Array.isArray(data21)){
const len4 = data21.length;
for(let i5=0; i5<len4; i5++){
let data22 = data21[i5];
if(!(data22 && typeof data22 == "object" && !Array.isArray(data22))){
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/log/" + i5, "#/properties/build/properties/steps/items/properties/log/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4+"/log", "#/properties/build/properties/steps/items/properties/log/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps/" + i4, "#/properties/build/properties/steps/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build/steps", "#/properties/build/properties/steps/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/build", "#/properties/build/type", "type", {type: "object"}, "must be object");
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
