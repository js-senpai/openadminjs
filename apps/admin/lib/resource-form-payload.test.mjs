import {test} from "vitest";
import assert from "node:assert/strict";
import {buildFormPayload, normalizeValue, editableFields} from "./resource-form-payload.ts";

const fields={title:{type:"text",required:true},count:{type:"number"},active:{type:"boolean"},metadata:{type:"json"},price:{type:"decimal"},status:{type:"select",options:["draft","published"]},hidden:{type:"hidden"},blocked:{type:"text",edit:false},secret:{type:"text",sensitive:true}};
test("create omits optional blanks and never coerces them to zero or false",()=>{
 const result=buildFormPayload(fields,"create",{title:"Hello",count:"",active:"",price:"",status:"",metadata:"",hidden:"hidden",secret:"secret"},null);
 assert.deepEqual(result.payload,{title:"Hello"});assert.deepEqual(result.errors,{});
});
test("edit writes only changed writable fields and preserves projected JSON",()=>{
 const result=buildFormPayload(fields,"edit",{title:"New",count:"3",metadata:'{\n  "visible": true\n}',active:"false",blocked:"new",secret:"new"},{title:"Old",count:3,metadata:{visible:true},active:false,blocked:"old"});
 assert.deepEqual(result.payload,{title:"New"});assert.deepEqual(result.errors,{});
});
test("reject malformed values and report each field",()=>{
 const result=buildFormPayload(fields,"create",{title:" ",count:"1e999",active:"maybe",metadata:"{",price:"1e4",status:"other"},null);
 assert.deepEqual(Object.keys(result.errors).sort(),["active","count","metadata","price","status","title"]);
});
test("explicit false zero and JSON null survive; decimal precision is preserved",()=>{
 const result=buildFormPayload(fields,"create",{title:"X",count:"0",active:"false",metadata:"null",price:"123456789012345678.12",status:"draft"},null);
 assert.deepEqual(result.payload,{title:"X",count:0,active:false,metadata:null,price:"123456789012345678.12",status:"draft"});
});
test("edit cannot clear a numeric or relation field via implicit zero or null",()=>{
 const result=buildFormPayload({...fields,parent:{type:"relation"}},"edit",{count:"",parent:""},{count:5,parent:"id"});
 assert.deepEqual(Object.keys(result.errors),["count","parent"]);assert.deepEqual(result.payload,{});
});
test("edit can clear an optional URL by writing null",()=>{
 const result=buildFormPayload({...fields,imageUrl:{type:"url"}},"edit",{title:"Old",imageUrl:""},{title:"Old",imageUrl:"https://example.test/a.png"});
 assert.deepEqual(result,{payload:{imageUrl:null},errors:{}});
});
test("never serialize missing initial edit data",()=>{
 const result=buildFormPayload(fields,"edit",{title:"X"},null);
 assert.deepEqual(result.payload,{});assert.ok(result.errors._form);
});
test("initial boolean and multiselect are normalized without changing their meaning",()=>{
 assert.equal(normalizeValue(false,"boolean"),"false");assert.equal(normalizeValue(null,"boolean"),"");
 assert.equal(normalizeValue(["a","b"],"multiselect"),"a,b");
});
test("editable field filter keeps explicit password entry but excludes sensitive stored data",()=>{
 const f=editableFields({...fields,password:{type:"password",sensitive:true}},"edit").map(([key])=>key);
 assert.ok(f.includes("password"));assert.ok(!f.includes("secret"));assert.ok(!f.includes("hidden"));assert.ok(!f.includes("blocked"));
});

test("preserves CRM amounts as strings and flags excess scale", () => {
  const fields = {amount:{type:"decimal",decimalScale:2,maxLength:17}};
  assert.deepEqual(buildFormPayload(fields,"create",{amount:"120.50"}),{payload:{amount:"120.50"},errors:{}});
  for (const amount of ["120.509","123456789012345678"]) {
    const result = buildFormPayload(fields,"create",{amount});
    assert.ok(result.errors.amount?.length);
    assert.equal(result.payload.amount,undefined);
  }
});

test("blocks fractions before submitting integer cents in create and edit forms (including inline edit)", () => {
  const fields = { cents: { type: "number", integer: true, required: true }, rate: { type: "number" } };
  for (const mode of ["create", "edit"]) {
    const initial = mode === "edit" ? { cents: 300, rate: 10 } : undefined;
    for (const cents of ["12.99", "12.00000000000000001", "9007199254740992"]) {
      const result = buildFormPayload(fields, mode, { cents, rate: "12.99" }, initial);
      assert.deepEqual(result.errors.cents, ["Enter a safe whole number."]);
      assert.equal(result.payload.cents, undefined);
    }
    assert.deepEqual(buildFormPayload(fields, mode, { cents: "1299", rate: "12.99" }, initial), { payload: { cents: 1299, rate: 12.99 }, errors: {} });
  }
});

test("checks Prisma Int bounds in forms and inline saves without restricting float fields", () => {
  const fields = { count: { type: "number", integer: true, min: -2147483648, max: 2147483647 }, rate: { type: "number" } };
  for (const mode of ["create", "edit"]) {
    const initial = mode === "edit" ? { count: 1, rate: 1 } : undefined;
    for (const count of ["2147483648", "-2147483649"]) {
      const result = buildFormPayload(fields, mode, { count, rate: "2147483648.5" }, initial);
      assert.ok(result.errors.count);
      assert.equal(result.payload.count, undefined);
      assert.equal(result.payload.rate, 2147483648.5);
    }
    for (const count of ["2147483647", "-2147483648"]) {
      assert.equal(buildFormPayload(fields, mode, { count, rate: "2.5" }, initial).payload.count, Number(count));
    }
  }
});
