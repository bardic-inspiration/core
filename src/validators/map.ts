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

function fail(errors, instancePath, schemaPath, keyword, params, message, propertyName) {
  const error = { instancePath, schemaPath, keyword, params, message };
  if (propertyName !== undefined) error.propertyName = propertyName;
  if (errors === null) return [error];
  errors.push(error);
  return errors;
}

const namePattern0 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[a-z][A-Za-z0-9_]*$";

"use strict";
export const map = validate21;
const schema6 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","map","ruleset"],"properties":{"format":{"const":4},"map":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"legend":{"type":"object","minProperties":1,"propertyNames":{"pattern":"^.$"},"additionalProperties":{"type":"object","propertyNames":{"pattern":namePattern0}}},"rows":{"type":"array","minItems":1,"items":{"anyOf":[{"type":"string","minLength":1},{"type":"array","minItems":1,"items":{"type":"string","minLength":1}}]}},"cells":{"type":"array","items":{"type":"object","required":["at"],"propertyNames":{"pattern":namePattern0},"properties":{"at":{"type":"array","items":{"type":"integer"},"minItems":2,"maxItems":3}}}},"places":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"array","items":{"type":"number"},"minItems":2,"maxItems":3},"size":{"type":"array","items":{"type":"number","exclusiveMinimum":0},"minItems":2,"maxItems":3}},"required":["at"]}},"levels":{"type":"integer","minimum":1}}};
const func2 = Object.prototype.hasOwnProperty;
const func3 = ucs2length;
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern2 = new RegExp("^.$", "u");
const pattern3 = new RegExp(namePattern0, "u");

function validate21(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.format === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "format"}, "must have required property '"+"format"+"'");
errors++;
}
if(data.map === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "map"}, "must have required property '"+"map"+"'");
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
if(data.map !== undefined){
let data1 = data.map;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
vErrors = fail(vErrors, instancePath+"/map", "#/properties/map/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
for(const key1 in data1){
if(!((key1 === "id") || (key1 === "title"))){
vErrors = fail(vErrors, instancePath+"/map", "#/properties/map/additionalProperties", "additionalProperties", {additionalProperty: key1}, "must NOT have additional properties");
errors++;
}
}
if(data1.id !== undefined){
let data2 = data1.id;
if(typeof data2 === "string"){
if(!pattern0.test(data2)){
vErrors = fail(vErrors, instancePath+"/map/id", "#/properties/map/properties/id/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/map/id", "#/properties/map/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
vErrors = fail(vErrors, instancePath+"/map/title", "#/properties/map/properties/title/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/map", "#/properties/map/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.ruleset !== undefined){
let data4 = data.ruleset;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.id === undefined){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
if(data4.version === undefined){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/required", "required", {missingProperty: "version"}, "must have required property '"+"version"+"'");
errors++;
}
for(const key2 in data4){
if(!((key2 === "id") || (key2 === "version"))){
vErrors = fail(vErrors, instancePath+"/ruleset", "#/properties/ruleset/additionalProperties", "additionalProperties", {additionalProperty: key2}, "must NOT have additional properties");
errors++;
}
}
if(data4.id !== undefined){
if(typeof data4.id !== "string"){
vErrors = fail(vErrors, instancePath+"/ruleset/id", "#/properties/ruleset/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data4.version !== undefined){
let data6 = data4.version;
if(typeof data6 === "string"){
if(!pattern1.test(data6)){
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
if(data.width !== undefined){
let data7 = data.width;
if(!((typeof data7 == "number") && (!(data7 % 1) && !isNaN(data7)))){
vErrors = fail(vErrors, instancePath+"/width", "#/properties/width/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data7 == "number"){
if(data7 < 1 || isNaN(data7)){
vErrors = fail(vErrors, instancePath+"/width", "#/properties/width/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
if(data.height !== undefined){
let data8 = data.height;
if(!((typeof data8 == "number") && (!(data8 % 1) && !isNaN(data8)))){
vErrors = fail(vErrors, instancePath+"/height", "#/properties/height/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data8 == "number"){
if(data8 < 1 || isNaN(data8)){
vErrors = fail(vErrors, instancePath+"/height", "#/properties/height/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
if(data.legend !== undefined){
let data9 = data.legend;
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
if(Object.keys(data9).length < 1){
vErrors = fail(vErrors, instancePath+"/legend", "#/properties/legend/minProperties", "minProperties", {limit: 1}, "must NOT have fewer than 1 properties");
errors++;
}
for(const key3 in data9){
const _errs23 = errors;
if(typeof key3 === "string"){
if(!pattern2.test(key3)){
vErrors = fail(vErrors, instancePath+"/legend", "#/properties/legend/propertyNames/pattern", "pattern", {pattern: "^.$"}, "must match pattern \""+"^.$"+"\"", key3);
errors++;
}
}
var valid3 = _errs23 === errors;
if(!valid3){
vErrors = fail(vErrors, instancePath+"/legend", "#/properties/legend/propertyNames", "propertyNames", {propertyName: key3}, "property name must be valid");
errors++;
}
}
for(const key4 in data9){
let data10 = data9[key4];
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
for(const key5 in data10){
const _errs27 = errors;
if(typeof key5 === "string"){
if(!pattern3.test(key5)){
vErrors = fail(vErrors, instancePath+"/legend/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/legend/additionalProperties/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key5);
errors++;
}
}
var valid5 = _errs27 === errors;
if(!valid5){
vErrors = fail(vErrors, instancePath+"/legend/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/legend/additionalProperties/propertyNames", "propertyNames", {propertyName: key5}, "property name must be valid");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/legend/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/legend/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/legend", "#/properties/legend/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.rows !== undefined){
let data11 = data.rows;
if(Array.isArray(data11)){
if(data11.length < 1){
vErrors = fail(vErrors, instancePath+"/rows", "#/properties/rows/minItems", "minItems", {limit: 1}, "must NOT have fewer than 1 items");
errors++;
}
const len0 = data11.length;
for(let i0=0; i0<len0; i0++){
let data12 = data11[i0];
const _errs31 = errors;
let valid8 = false;
const _errs32 = errors;
if(typeof data12 === "string"){
if(func3(data12) < 1){
vErrors = fail(vErrors, instancePath+"/rows/" + i0, "#/properties/rows/items/anyOf/0/minLength", "minLength", {limit: 1}, "must NOT have fewer than 1 characters");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/rows/" + i0, "#/properties/rows/items/anyOf/0/type", "type", {type: "string"}, "must be string");
errors++;
}
var _valid0 = _errs32 === errors;
valid8 = valid8 || _valid0;
if(!valid8){
const _errs34 = errors;
if(Array.isArray(data12)){
if(data12.length < 1){
vErrors = fail(vErrors, instancePath+"/rows/" + i0, "#/properties/rows/items/anyOf/1/minItems", "minItems", {limit: 1}, "must NOT have fewer than 1 items");
errors++;
}
const len1 = data12.length;
for(let i1=0; i1<len1; i1++){
let data13 = data12[i1];
if(typeof data13 === "string"){
if(func3(data13) < 1){
vErrors = fail(vErrors, instancePath+"/rows/" + i0+"/" + i1, "#/properties/rows/items/anyOf/1/items/minLength", "minLength", {limit: 1}, "must NOT have fewer than 1 characters");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/rows/" + i0+"/" + i1, "#/properties/rows/items/anyOf/1/items/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/rows/" + i0, "#/properties/rows/items/anyOf/1/type", "type", {type: "array"}, "must be array");
errors++;
}
var _valid0 = _errs34 === errors;
valid8 = valid8 || _valid0;
}
if(!valid8){
vErrors = fail(vErrors, instancePath+"/rows/" + i0, "#/properties/rows/items/anyOf", "anyOf", {}, "must match a schema in anyOf");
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
vErrors = fail(vErrors, instancePath+"/rows", "#/properties/rows/type", "type", {type: "array"}, "must be array");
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
vErrors = fail(vErrors, instancePath+"/cells/" + i2, "#/properties/cells/items/required", "required", {missingProperty: "at"}, "must have required property '"+"at"+"'");
errors++;
}
for(const key6 in data15){
const _errs42 = errors;
if(typeof key6 === "string"){
if(!pattern3.test(key6)){
vErrors = fail(vErrors, instancePath+"/cells/" + i2, "#/properties/cells/items/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key6);
errors++;
}
}
var valid13 = _errs42 === errors;
if(!valid13){
vErrors = fail(vErrors, instancePath+"/cells/" + i2, "#/properties/cells/items/propertyNames", "propertyNames", {propertyName: key6}, "property name must be valid");
errors++;
}
}
if(data15.at !== undefined){
let data16 = data15.at;
if(Array.isArray(data16)){
if(data16.length > 3){
vErrors = fail(vErrors, instancePath+"/cells/" + i2+"/at", "#/properties/cells/items/properties/at/maxItems", "maxItems", {limit: 3}, "must NOT have more than 3 items");
errors++;
}
if(data16.length < 2){
vErrors = fail(vErrors, instancePath+"/cells/" + i2+"/at", "#/properties/cells/items/properties/at/minItems", "minItems", {limit: 2}, "must NOT have fewer than 2 items");
errors++;
}
const len3 = data16.length;
for(let i3=0; i3<len3; i3++){
let data17 = data16[i3];
if(!((typeof data17 == "number") && (!(data17 % 1) && !isNaN(data17)))){
vErrors = fail(vErrors, instancePath+"/cells/" + i2+"/at/" + i3, "#/properties/cells/items/properties/at/items/type", "type", {type: "integer"}, "must be integer");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/cells/" + i2+"/at", "#/properties/cells/items/properties/at/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/cells/" + i2, "#/properties/cells/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/cells", "#/properties/cells/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.places !== undefined){
let data18 = data.places;
if(data18 && typeof data18 == "object" && !Array.isArray(data18)){
for(const key7 in data18){
const _errs49 = errors;
if(typeof key7 === "string"){
if(!pattern3.test(key7)){
vErrors = fail(vErrors, instancePath+"/places", "#/properties/places/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key7);
errors++;
}
}
var valid17 = _errs49 === errors;
if(!valid17){
vErrors = fail(vErrors, instancePath+"/places", "#/properties/places/propertyNames", "propertyNames", {propertyName: key7}, "property name must be valid");
errors++;
}
}
for(const key8 in data18){
let data19 = data18[key8];
if(data19 && typeof data19 == "object" && !Array.isArray(data19)){
if(data19.at === undefined){
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/places/additionalProperties/required", "required", {missingProperty: "at"}, "must have required property '"+"at"+"'");
errors++;
}
for(const key9 in data19){
if(!((key9 === "at") || (key9 === "size"))){
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/places/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key9}, "must NOT have additional properties");
errors++;
}
}
if(data19.at !== undefined){
let data20 = data19.at;
if(Array.isArray(data20)){
if(data20.length > 3){
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at", "#/properties/places/additionalProperties/properties/at/maxItems", "maxItems", {limit: 3}, "must NOT have more than 3 items");
errors++;
}
if(data20.length < 2){
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at", "#/properties/places/additionalProperties/properties/at/minItems", "minItems", {limit: 2}, "must NOT have fewer than 2 items");
errors++;
}
const len4 = data20.length;
for(let i4=0; i4<len4; i4++){
if(!(typeof data20[i4] == "number")){
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at/" + i4, "#/properties/places/additionalProperties/properties/at/items/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/at", "#/properties/places/additionalProperties/properties/at/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data19.size !== undefined){
let data22 = data19.size;
if(Array.isArray(data22)){
if(data22.length > 3){
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size", "#/properties/places/additionalProperties/properties/size/maxItems", "maxItems", {limit: 3}, "must NOT have more than 3 items");
errors++;
}
if(data22.length < 2){
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size", "#/properties/places/additionalProperties/properties/size/minItems", "minItems", {limit: 2}, "must NOT have fewer than 2 items");
errors++;
}
const len5 = data22.length;
for(let i5=0; i5<len5; i5++){
let data23 = data22[i5];
if(typeof data23 == "number"){
if(data23 <= 0 || isNaN(data23)){
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i5, "#/properties/places/additionalProperties/properties/size/items/exclusiveMinimum", "exclusiveMinimum", {comparison: ">", limit: 0}, "must be > 0");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i5, "#/properties/places/additionalProperties/properties/size/items/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1")+"/size", "#/properties/places/additionalProperties/properties/size/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/places/" + key8.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/places/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/places", "#/properties/places/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.levels !== undefined){
let data24 = data.levels;
if(!((typeof data24 == "number") && (!(data24 % 1) && !isNaN(data24)))){
vErrors = fail(vErrors, instancePath+"/levels", "#/properties/levels/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data24 == "number"){
if(data24 < 1 || isNaN(data24)){
vErrors = fail(vErrors, instancePath+"/levels", "#/properties/levels/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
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
