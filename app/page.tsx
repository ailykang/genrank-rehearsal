import { category } from "../lib/shop";
import { load } from "../lib/server";
import Rehearsal from "./rehearsal";
export const dynamic="force-dynamic";
export default async function Page() {
  return <Rehearsal data={await load(category)} dept={category}/>;
}
