// @ts-nocheck
// Generated from src/schemas.ts by scripts/validators.ts — do not edit by hand.
// Run `npm run validators` to regenerate after changing a schema.

const namePattern0 = "^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)[a-z][A-Za-z0-9_]*$";

"use strict";
export const behaviorSet = validate21;
const schema6 = {"$defs":{"expr":{"type":["string","number","boolean"]},"name":{"type":"string","pattern":namePattern0},"exprMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}},"typeMap":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"string"}}},"type":"object","additionalProperties":false,"required":["format","behaviorSet","ruleset","behaviors"],"properties":{"format":{"const":4},"behaviorSet":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]*$"},"title":{"type":"string"}},"required":["id"]},"ruleset":{"type":"object","additionalProperties":false,"properties":{"id":{"type":"string"},"version":{"type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"}},"required":["id","version"]},"extensions":{"type":"array","items":{"type":"string"},"uniqueItems":true},"behaviors":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"object","additionalProperties":false,"properties":{"doc":{"type":"string"},"scores":{"$ref":"#/$defs/exprMap"},"chooseParam":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"$ref":"#/$defs/exprMap"}},"goals":{"type":"array","items":{"type":"object","additionalProperties":false,"properties":{"name":{"type":"string"},"when":{"$ref":"#/$defs/expr"},"scale":{"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":"number"}}},"required":["name","when","scale"]}}},"required":[]}}}};
const pattern0 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
const pattern1 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern2 = new RegExp(namePattern0, "u");
const schema7 = {"type":"object","propertyNames":{"pattern":namePattern0},"additionalProperties":{"type":["string","number","boolean"]}};

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(data && typeof data == "object" && !Array.isArray(data)){
for(const key0 in data){
const _errs1 = errors;
if(typeof key0 === "string"){
if(!pattern2.test(key0)){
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
const err2 = {instancePath:instancePath+"/" + key1.replace(/~/g, "~0").replace(/\//g, "~1"),schemaPath:"#/additionalProperties/type",keyword:"type",params:{type: schema7.additionalProperties.type},message:"must be string,number,boolean"};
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
const err22 = {instancePath:instancePath+"/behaviors",schemaPath:"#/properties/behaviors/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key3};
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
if(!(validate22(data10.scores, {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/scores",parentData:data10,parentDataProperty:"scores",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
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
const err26 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam",schemaPath:"#/properties/behaviors/additionalProperties/properties/chooseParam/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key6};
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
if(!(validate22(data13[key7], {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/chooseParam/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data13,parentDataProperty:key7,rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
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
if(!(validate25(data16.when, {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/when",parentData:data16,parentDataProperty:"when",rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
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
const err34 = {instancePath:instancePath+"/behaviors/" + key4.replace(/~/g, "~0").replace(/\//g, "~1")+"/goals/" + i2+"/scale",schemaPath:"#/properties/behaviors/additionalProperties/properties/goals/items/properties/scale/propertyNames/pattern",keyword:"pattern",params:{pattern: namePattern0},message:"must match pattern \""+namePattern0+"\"",propertyName:key9};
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
validate21.errors = vErrors;
return errors === 0;
}
