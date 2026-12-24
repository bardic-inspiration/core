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
const namePattern1 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[A-Za-z][A-Za-z0-9_-]*$";

"use strict";
export const scenario = validate21;
const schema6 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","scenario","ruleset","seats"],"properties":{"format":{"const":4},"scenario":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"seats":{"type":"object","minProperties":1,"propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"behavior":{"$ref":"#/$defs/name"},"referee":{"type":"boolean"}},"required":[]}},"map":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"space":{"type":"object","additionalProperties":false,"properties":{"width":{"type":"integer","minimum":1},"height":{"type":"integer","minimum":1},"levels":{"type":"integer","minimum":1},"cells":{"type":"array","items":{"type":"object","required":["at"],"propertyNames":{"pattern":namePattern0},"properties":{"at":{"type":"array","items":{"type":"integer"},"minItems":2,"maxItems":3}}}},"places":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"array","items":{"type":"number"},"minItems":2,"maxItems":3},"size":{"type":"array","items":{"type":"number","exclusiveMinimum":0},"minItems":2,"maxItems":3}},"required":["at"]}}},"required":["width","height"]},"game":{"type":"object"},"entities":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":namePattern1},"kind":{"$ref":"#/$defs/name"},"fields":{"type":"object"}},"required":["kind"]}},"links":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"rel":{"$ref":"#/$defs/name"},"from":{"type":"string"},"to":{"type":"string"}},"required":["rel","from","to"]}},"end":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"at":{"type":"string","minLength":1},"when":{"$ref":"#/$defs/expr"},"outcome":{"$ref":"#/$defs/exprMap"}},"required":["when","outcome"]}},"limits":{"type":"object","additionalProperties":false,"properties":{"maxDecisions":{"type":"integer","minimum":1}},"required":[]}}};
const func2 = Object.prototype.hasOwnProperty;
const func3 = ucs2length;
const pattern0 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern1 = new RegExp(namePattern0, "u");
const pattern3 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern6 = new RegExp(namePattern1, "u");
const schema7 = {"type":"string","pattern":namePattern0};

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(typeof data === "string"){
if(!pattern1.test(data)){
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

function validate26(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(((typeof data !== "string") && (!(typeof data == "number"))) && (typeof data !== "boolean")){
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: schema8.type}, "must be string,number,boolean");
errors++;
}
validate26.errors = vErrors;
return errors === 0;
}

const schema9 = {"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}};

function validate28(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern1.test(key0)){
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
vErrors = fail(vErrors, instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"), "#/additionalProperties/type", "type", {type: schema9.additionalProperties.type}, "must be string,number,boolean");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath, "#/type", "type", {type: "object"}, "must be object");
errors++;
}
validate28.errors = vErrors;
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
if(data.scenario === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "scenario"}, "must have required property '"+"scenario"+"'");
errors++;
}
if(data.ruleset === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "ruleset"}, "must have required property '"+"ruleset"+"'");
errors++;
}
if(data.seats === undefined){
vErrors = fail(vErrors, instancePath, "#/required", "required", {missingProperty: "seats"}, "must have required property '"+"seats"+"'");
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
if(data.scenario !== undefined){
let data1 = data.scenario;
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(data1.id === undefined){
vErrors = fail(vErrors, instancePath+"/scenario", "#/properties/scenario/required", "required", {missingProperty: "id"}, "must have required property '"+"id"+"'");
errors++;
}
for(const key1 in data1){
if(!((key1 === "id") || (key1 === "title"))){
vErrors = fail(vErrors, instancePath+"/scenario", "#/properties/scenario/additionalProperties", "additionalProperties", {additionalProperty: key1}, "must NOT have additional properties");
errors++;
}
}
if(data1.id !== undefined){
if(typeof data1.id !== "string"){
vErrors = fail(vErrors, instancePath+"/scenario/id", "#/properties/scenario/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data1.title !== undefined){
if(typeof data1.title !== "string"){
vErrors = fail(vErrors, instancePath+"/scenario/title", "#/properties/scenario/properties/title/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/scenario", "#/properties/scenario/type", "type", {type: "object"}, "must be object");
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
if(!pattern0.test(data6)){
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
if(data.seats !== undefined){
let data7 = data.seats;
if(data7 && typeof data7 == "object" && !Array.isArray(data7)){
if(Object.keys(data7).length < 1){
vErrors = fail(vErrors, instancePath+"/seats", "#/properties/seats/minProperties", "minProperties", {limit: 1}, "must NOT have fewer than 1 properties");
errors++;
}
for(const key3 in data7){
const _errs19 = errors;
if(typeof key3 === "string"){
if(!pattern1.test(key3)){
vErrors = fail(vErrors, instancePath+"/seats", "#/properties/seats/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key3);
errors++;
}
}
var valid3 = _errs19 === errors;
if(!valid3){
vErrors = fail(vErrors, instancePath+"/seats", "#/properties/seats/propertyNames", "propertyNames", {propertyName: key3}, "property name must be valid");
errors++;
}
}
for(const key4 in data7){
let data8 = data7[key4];
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
for(const key5 in data8){
if(!((key5 === "behavior") || (key5 === "referee"))){
vErrors = fail(vErrors, instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/seats/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key5}, "must NOT have additional properties");
errors++;
}
}
if(data8.behavior !== undefined){
if(!(validate22(data8.behavior, {instancePath:instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/behavior",parentData:data8,parentDataProperty:"behavior",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data8.referee !== undefined){
if(typeof data8.referee !== "boolean"){
vErrors = fail(vErrors, instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/referee", "#/properties/seats/additionalProperties/properties/referee/type", "type", {type: "boolean"}, "must be boolean");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/seats/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/seats/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/seats", "#/properties/seats/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.map !== undefined){
let data11 = data.map;
if(typeof data11 === "string"){
if(!pattern3.test(data11)){
vErrors = fail(vErrors, instancePath+"/map", "#/properties/map/pattern", "pattern", {pattern: "^[a-z0-9][a-z0-9-]*$"}, "must match pattern \""+"^[a-z0-9][a-z0-9-]*$"+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/map", "#/properties/map/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data.space !== undefined){
let data12 = data.space;
if(data12 && typeof data12 == "object" && !Array.isArray(data12)){
if(data12.width === undefined){
vErrors = fail(vErrors, instancePath+"/space", "#/properties/space/required", "required", {missingProperty: "width"}, "must have required property '"+"width"+"'");
errors++;
}
if(data12.height === undefined){
vErrors = fail(vErrors, instancePath+"/space", "#/properties/space/required", "required", {missingProperty: "height"}, "must have required property '"+"height"+"'");
errors++;
}
for(const key6 in data12){
if(!(((((key6 === "width") || (key6 === "height")) || (key6 === "levels")) || (key6 === "cells")) || (key6 === "places"))){
vErrors = fail(vErrors, instancePath+"/space", "#/properties/space/additionalProperties", "additionalProperties", {additionalProperty: key6}, "must NOT have additional properties");
errors++;
}
}
if(data12.width !== undefined){
let data13 = data12.width;
if(!((typeof data13 == "number") && (!(data13 % 1) && !isNaN(data13)))){
vErrors = fail(vErrors, instancePath+"/space/width", "#/properties/space/properties/width/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data13 == "number"){
if(data13 < 1 || isNaN(data13)){
vErrors = fail(vErrors, instancePath+"/space/width", "#/properties/space/properties/width/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
if(data12.height !== undefined){
let data14 = data12.height;
if(!((typeof data14 == "number") && (!(data14 % 1) && !isNaN(data14)))){
vErrors = fail(vErrors, instancePath+"/space/height", "#/properties/space/properties/height/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data14 == "number"){
if(data14 < 1 || isNaN(data14)){
vErrors = fail(vErrors, instancePath+"/space/height", "#/properties/space/properties/height/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
if(data12.levels !== undefined){
let data15 = data12.levels;
if(!((typeof data15 == "number") && (!(data15 % 1) && !isNaN(data15)))){
vErrors = fail(vErrors, instancePath+"/space/levels", "#/properties/space/properties/levels/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data15 == "number"){
if(data15 < 1 || isNaN(data15)){
vErrors = fail(vErrors, instancePath+"/space/levels", "#/properties/space/properties/levels/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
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
vErrors = fail(vErrors, instancePath+"/space/cells/" + i0, "#/properties/space/properties/cells/items/required", "required", {missingProperty: "at"}, "must have required property '"+"at"+"'");
errors++;
}
for(const key7 in data17){
const _errs42 = errors;
if(typeof key7 === "string"){
if(!pattern1.test(key7)){
vErrors = fail(vErrors, instancePath+"/space/cells/" + i0, "#/properties/space/properties/cells/items/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key7);
errors++;
}
}
var valid9 = _errs42 === errors;
if(!valid9){
vErrors = fail(vErrors, instancePath+"/space/cells/" + i0, "#/properties/space/properties/cells/items/propertyNames", "propertyNames", {propertyName: key7}, "property name must be valid");
errors++;
}
}
if(data17.at !== undefined){
let data18 = data17.at;
if(Array.isArray(data18)){
if(data18.length > 3){
vErrors = fail(vErrors, instancePath+"/space/cells/" + i0+"/at", "#/properties/space/properties/cells/items/properties/at/maxItems", "maxItems", {limit: 3}, "must NOT have more than 3 items");
errors++;
}
if(data18.length < 2){
vErrors = fail(vErrors, instancePath+"/space/cells/" + i0+"/at", "#/properties/space/properties/cells/items/properties/at/minItems", "minItems", {limit: 2}, "must NOT have fewer than 2 items");
errors++;
}
const len1 = data18.length;
for(let i1=0; i1<len1; i1++){
let data19 = data18[i1];
if(!((typeof data19 == "number") && (!(data19 % 1) && !isNaN(data19)))){
vErrors = fail(vErrors, instancePath+"/space/cells/" + i0+"/at/" + i1, "#/properties/space/properties/cells/items/properties/at/items/type", "type", {type: "integer"}, "must be integer");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/cells/" + i0+"/at", "#/properties/space/properties/cells/items/properties/at/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/cells/" + i0, "#/properties/space/properties/cells/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/cells", "#/properties/space/properties/cells/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data12.places !== undefined){
let data20 = data12.places;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
for(const key8 in data20){
const _errs49 = errors;
if(typeof key8 === "string"){
if(!pattern1.test(key8)){
vErrors = fail(vErrors, instancePath+"/space/places", "#/properties/space/properties/places/propertyNames/pattern", "pattern", {pattern: namePattern0}, "must match pattern \""+namePattern0+"\"", key8);
errors++;
}
}
var valid13 = _errs49 === errors;
if(!valid13){
vErrors = fail(vErrors, instancePath+"/space/places", "#/properties/space/properties/places/propertyNames", "propertyNames", {propertyName: key8}, "property name must be valid");
errors++;
}
}
for(const key9 in data20){
let data21 = data20[key9];
if(data21 && typeof data21 == "object" && !Array.isArray(data21)){
if(data21.at === undefined){
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/places/additionalProperties/required", "required", {missingProperty: "at"}, "must have required property '"+"at"+"'");
errors++;
}
for(const key10 in data21){
if(!((key10 === "at") || (key10 === "size"))){
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/places/additionalProperties/additionalProperties", "additionalProperties", {additionalProperty: key10}, "must NOT have additional properties");
errors++;
}
}
if(data21.at !== undefined){
let data22 = data21.at;
if(Array.isArray(data22)){
if(data22.length > 3){
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at", "#/properties/space/properties/places/additionalProperties/properties/at/maxItems", "maxItems", {limit: 3}, "must NOT have more than 3 items");
errors++;
}
if(data22.length < 2){
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at", "#/properties/space/properties/places/additionalProperties/properties/at/minItems", "minItems", {limit: 2}, "must NOT have fewer than 2 items");
errors++;
}
const len2 = data22.length;
for(let i2=0; i2<len2; i2++){
if(!(typeof data22[i2] == "number")){
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at/" + i2, "#/properties/space/properties/places/additionalProperties/properties/at/items/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/at", "#/properties/space/properties/places/additionalProperties/properties/at/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data21.size !== undefined){
let data24 = data21.size;
if(Array.isArray(data24)){
if(data24.length > 3){
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size", "#/properties/space/properties/places/additionalProperties/properties/size/maxItems", "maxItems", {limit: 3}, "must NOT have more than 3 items");
errors++;
}
if(data24.length < 2){
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size", "#/properties/space/properties/places/additionalProperties/properties/size/minItems", "minItems", {limit: 2}, "must NOT have fewer than 2 items");
errors++;
}
const len3 = data24.length;
for(let i3=0; i3<len3; i3++){
let data25 = data24[i3];
if(typeof data25 == "number"){
if(data25 <= 0 || isNaN(data25)){
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i3, "#/properties/space/properties/places/additionalProperties/properties/size/items/exclusiveMinimum", "exclusiveMinimum", {comparison: ">", limit: 0}, "must be > 0");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size/" + i3, "#/properties/space/properties/places/additionalProperties/properties/size/items/type", "type", {type: "number"}, "must be number");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1")+"/size", "#/properties/space/properties/places/additionalProperties/properties/size/type", "type", {type: "array"}, "must be array");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/places/" + key9.replace(/~/g, "~0").replace(/\//g, "~1"), "#/properties/space/properties/places/additionalProperties/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space/places", "#/properties/space/properties/places/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/space", "#/properties/space/type", "type", {type: "object"}, "must be object");
errors++;
}
}
if(data.game !== undefined){
let data26 = data.game;
if(!(data26 && typeof data26 == "object" && !Array.isArray(data26))){
vErrors = fail(vErrors, instancePath+"/game", "#/properties/game/type", "type", {type: "object"}, "must be object");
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
vErrors = fail(vErrors, instancePath+"/entities/" + i4, "#/properties/entities/items/required", "required", {missingProperty: "kind"}, "must have required property '"+"kind"+"'");
errors++;
}
for(const key11 in data28){
if(!(((key11 === "id") || (key11 === "kind")) || (key11 === "fields"))){
vErrors = fail(vErrors, instancePath+"/entities/" + i4, "#/properties/entities/items/additionalProperties", "additionalProperties", {additionalProperty: key11}, "must NOT have additional properties");
errors++;
}
}
if(data28.id !== undefined){
let data29 = data28.id;
if(typeof data29 === "string"){
if(!pattern6.test(data29)){
vErrors = fail(vErrors, instancePath+"/entities/" + i4+"/id", "#/properties/entities/items/properties/id/pattern", "pattern", {pattern: namePattern1}, "must match pattern \""+namePattern1+"\"");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/entities/" + i4+"/id", "#/properties/entities/items/properties/id/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data28.kind !== undefined){
if(!(validate22(data28.kind, {instancePath:instancePath+"/entities/" + i4+"/kind",parentData:data28,parentDataProperty:"kind",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data28.fields !== undefined){
let data31 = data28.fields;
if(!(data31 && typeof data31 == "object" && !Array.isArray(data31))){
vErrors = fail(vErrors, instancePath+"/entities/" + i4+"/fields", "#/properties/entities/items/properties/fields/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/entities/" + i4, "#/properties/entities/items/type", "type", {type: "object"}, "must be object");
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
let data32 = data.links;
if(Array.isArray(data32)){
const len5 = data32.length;
for(let i5=0; i5<len5; i5++){
let data33 = data32[i5];
if(data33 && typeof data33 == "object" && !Array.isArray(data33)){
if(data33.rel === undefined){
vErrors = fail(vErrors, instancePath+"/links/" + i5, "#/properties/links/items/required", "required", {missingProperty: "rel"}, "must have required property '"+"rel"+"'");
errors++;
}
if(data33.from === undefined){
vErrors = fail(vErrors, instancePath+"/links/" + i5, "#/properties/links/items/required", "required", {missingProperty: "from"}, "must have required property '"+"from"+"'");
errors++;
}
if(data33.to === undefined){
vErrors = fail(vErrors, instancePath+"/links/" + i5, "#/properties/links/items/required", "required", {missingProperty: "to"}, "must have required property '"+"to"+"'");
errors++;
}
for(const key12 in data33){
if(!(((key12 === "rel") || (key12 === "from")) || (key12 === "to"))){
vErrors = fail(vErrors, instancePath+"/links/" + i5, "#/properties/links/items/additionalProperties", "additionalProperties", {additionalProperty: key12}, "must NOT have additional properties");
errors++;
}
}
if(data33.rel !== undefined){
if(!(validate22(data33.rel, {instancePath:instancePath+"/links/" + i5+"/rel",parentData:data33,parentDataProperty:"rel",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
}
if(data33.from !== undefined){
if(typeof data33.from !== "string"){
vErrors = fail(vErrors, instancePath+"/links/" + i5+"/from", "#/properties/links/items/properties/from/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data33.to !== undefined){
if(typeof data33.to !== "string"){
vErrors = fail(vErrors, instancePath+"/links/" + i5+"/to", "#/properties/links/items/properties/to/type", "type", {type: "string"}, "must be string");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/links/" + i5, "#/properties/links/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/links", "#/properties/links/type", "type", {type: "array"}, "must be array");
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
vErrors = fail(vErrors, instancePath+"/end/" + i6, "#/properties/end/items/required", "required", {missingProperty: "when"}, "must have required property '"+"when"+"'");
errors++;
}
if(data38.outcome === undefined){
vErrors = fail(vErrors, instancePath+"/end/" + i6, "#/properties/end/items/required", "required", {missingProperty: "outcome"}, "must have required property '"+"outcome"+"'");
errors++;
}
for(const key13 in data38){
if(!(((key13 === "at") || (key13 === "when")) || (key13 === "outcome"))){
vErrors = fail(vErrors, instancePath+"/end/" + i6, "#/properties/end/items/additionalProperties", "additionalProperties", {additionalProperty: key13}, "must NOT have additional properties");
errors++;
}
}
if(data38.at !== undefined){
let data39 = data38.at;
if(typeof data39 === "string"){
if(func3(data39) < 1){
vErrors = fail(vErrors, instancePath+"/end/" + i6+"/at", "#/properties/end/items/properties/at/minLength", "minLength", {limit: 1}, "must NOT have fewer than 1 characters");
errors++;
}
}
else {
vErrors = fail(vErrors, instancePath+"/end/" + i6+"/at", "#/properties/end/items/properties/at/type", "type", {type: "string"}, "must be string");
errors++;
}
}
if(data38.when !== undefined){
if(!(validate26(data38.when, {instancePath:instancePath+"/end/" + i6+"/when",parentData:data38,parentDataProperty:"when",rootData}))){
vErrors = vErrors === null ? validate26.errors : vErrors.concat(validate26.errors);
errors = vErrors.length;
}
}
if(data38.outcome !== undefined){
if(!(validate28(data38.outcome, {instancePath:instancePath+"/end/" + i6+"/outcome",parentData:data38,parentDataProperty:"outcome",rootData}))){
vErrors = vErrors === null ? validate28.errors : vErrors.concat(validate28.errors);
errors = vErrors.length;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/end/" + i6, "#/properties/end/items/type", "type", {type: "object"}, "must be object");
errors++;
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/end", "#/properties/end/type", "type", {type: "array"}, "must be array");
errors++;
}
}
if(data.limits !== undefined){
let data42 = data.limits;
if(data42 && typeof data42 == "object" && !Array.isArray(data42)){
for(const key14 in data42){
if(!(key14 === "maxDecisions")){
vErrors = fail(vErrors, instancePath+"/limits", "#/properties/limits/additionalProperties", "additionalProperties", {additionalProperty: key14}, "must NOT have additional properties");
errors++;
}
}
if(data42.maxDecisions !== undefined){
let data43 = data42.maxDecisions;
if(!((typeof data43 == "number") && (!(data43 % 1) && !isNaN(data43)))){
vErrors = fail(vErrors, instancePath+"/limits/maxDecisions", "#/properties/limits/properties/maxDecisions/type", "type", {type: "integer"}, "must be integer");
errors++;
}
if(typeof data43 == "number"){
if(data43 < 1 || isNaN(data43)){
vErrors = fail(vErrors, instancePath+"/limits/maxDecisions", "#/properties/limits/properties/maxDecisions/minimum", "minimum", {comparison: ">=", limit: 1}, "must be >= 1");
errors++;
}
}
}
}
else {
vErrors = fail(vErrors, instancePath+"/limits", "#/properties/limits/type", "type", {type: "object"}, "must be object");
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
