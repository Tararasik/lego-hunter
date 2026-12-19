import { Link } from "react-router-dom";

export function SetPartsChecklistLink({ setNumber }: { setNumber: string }) {
  return (
    <>
      {" · "}
      <Link to={`/sets/${setNumber}/parts`}>Parts checklist</Link>
    </>
  );
}