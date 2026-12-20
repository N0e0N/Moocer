"use client";
import {PencilSimple} from "@phosphor-icons/react";
import DesignIcon from "./design-icon";
import type {ArtifactCard} from "@/lib/product/cards";
export default function ArtifactCards({cards,onOpen,onReference,disabled}:{cards:ArtifactCard[];onOpen:(card:ArtifactCard)=>void;onReference:(card:ArtifactCard)=>void;disabled?:boolean}){
 const results=cards.filter(card=>card.status!=="empty");
 if(!results.length)return null;
 return <div className="agent-artifact-cards" aria-label="课程产物卡片">{results.map(card=>{const icon=card.artifact==="analysis"?"FileText":card.artifact==="preview"?"ArtifactPreview":"Film";return <section className="agent-artifact-card" key={card.artifact} aria-label={`${card.title}产物`}><button type="button" className="agent-artifact-open" disabled={disabled} onClick={()=>onOpen(card)} aria-label={`打开${card.title}产物`}><DesignIcon name={icon}/><span><strong>{card.title}{card.page?` · 第 ${card.page} 页`:""}</strong></span><DesignIcon name="ArrowRight"/></button><button type="button" className="agent-artifact-edit" disabled={disabled} onClick={()=>onReference(card)} aria-label={`继续修改${card.title}`} title="继续修改"><PencilSimple size={17}/></button></section>;})}</div>;
}
