import {validateTrack} from './config.mjs';

// Pure revision operations. Claude supplies persistent storage and atomic CAS.
export function draftFrom(track,{revision='draft-'+Date.now()}={}){validateTrack(track);const draft=structuredClone(track);draft.parentRevision=track.status==='draft'?(track.parentRevision||track.revision):track.revision;draft.revision=revision;draft.status='draft';return draft}
export function publishDraft(draft,currentPublished,{expectedRevision,note}={}){
 validateTrack(draft);validateTrack(currentPublished,{publishedOnly:true});
 if(draft.id!==currentPublished.id||draft.status!=='draft')throw Error('Not a matching draft');
 if(currentPublished.revision!==expectedRevision||draft.parentRevision!==expectedRevision)throw Error('Published revision changed; review before publishing');
 if(typeof note!=='string'||!note.trim())throw Error('A publication note is required');
 const result=structuredClone(draft);result.status='published';result.publication={previousRevision:currentPublished.revision,note:note.trim()};return validateTrack(result,{publishedOnly:true});
}
export function restoreAsDraft(version,currentPublished,{revision='restore-'+Date.now()}={}){if(version.id!==currentPublished.id)throw Error('Wrong track');const draft=draftFrom(version,{revision});draft.parentRevision=currentPublished.revision;return draft}
