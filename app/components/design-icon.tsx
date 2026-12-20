/** Original static icons from the approved Figma file; keep their intrinsic SVG geometry. */
export default function DesignIcon({name}:{name:string}){return <span className="design-icon" aria-hidden="true"><img src={`/figma/${name}.svg`} alt=""/></span>;}
