import { category } from "../lib/shop";
import { load } from "../lib/server";
import { getExternalContext } from "../lib/external-context.server";
import Rehearsal from "./rehearsal";
export const dynamic="force-dynamic";
export default async function Page() {
  const [data, external] = await Promise.all([load(category), getExternalContext()]);
  return <Rehearsal data={data} dept={category} external={external}/>;
}
