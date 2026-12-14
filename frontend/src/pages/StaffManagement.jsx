import React, { useState } from 'react';
import { SectionTitle } from '../components/UI.jsx';
import { money } from '../data/hotel.js';
import { StaffAction, StaffData, StaffTable, useStaffData } from './StaffUI.jsx';

const enabled = [['true', 'Active'], ['false', 'Inactive']];

function Inventory({ api }) {
  const state = useStaffData(api, 'inventory/');
  const [selected, setSelected] = useState('');
  return <><SectionTitle title="Rates & inventory" /><StaffData state={state}>{data => {
    const chosen = data.room_types.find(item => item.slug === selected);
    const types = data.room_types.map(item => [item.slug,item.name]);
    const numbers = data.rooms.map(room => [room.number,room.number]);
    return <>
      <StaffTable title="Room types" headings={['Room type', 'Capacity', 'Nightly rate', 'Photos', 'Status', 'Action']}
        rows={data.room_types.map(item => [item.slug,item.name,item.capacity,money(item.base_rate),item.photos?.length ?? 0,item.active ? 'Active' : 'Inactive',
          <button type="button" onClick={() => setSelected(item.slug)}>Edit {item.name}</button>])} />
      <div className="staff-card-grid flow-content">
        <StaffAction key={chosen?.slug || 'new'} title={chosen ? 'Edit room type' : 'Add room type'} fields={[
          ...(!chosen ? [{name:'slug',label:'Room type slug',pattern:'[a-z0-9-]+',maxLength:50}] : []),
          {name:'name',label:'Name',value:chosen?.name,maxLength:120},
          {name:'description',label:'Description',value:chosen?.description,optional:true},
          {name:'size',label:'Room size (m²)',type:'number',min:1,max:32767,value:chosen?.size ?? '',optional:true},
          {name:'bed',label:'Bed setup',value:chosen?.bed,maxLength:100,optional:true},
          {name:'amenities',label:'Amenities (comma separated)',value:chosen?.amenities,maxLength:300,optional:true},
          ...(!chosen ? [{name:'room_number',label:'First physical room number (optional)',maxLength:24,optional:true}] : []),
          {name:'photos',label:'Room photos · up to 4 (JPG, PNG, WebP)',type:'file',accept:'image/jpeg,image/png,image/webp',multiple:true,optional:true},
          {name:'capacity',label:'Guest capacity',type:'number',min:1,value:chosen?.capacity || 2},
          {name:'base_rate',label:'Base nightly rate (INR)',type:'number',min:0,step:0.01,value:chosen?.base_rate},
          {name:'active',label:'Status',value:String(chosen?.active ?? true),options:enabled},
        ]} beforeButton={<small>Choose photos to replace the gallery. Add an active physical room to accept bookings.</small>}
          submit={({slug,photos,...values}) => {
            if (photos.length > 4 || photos.some(photo => photo.size > 4 * 1024 * 1024)) {
              throw new Error('Choose up to four photos, each 4 MB or smaller.');
            }
            const data = new FormData();
            for (const [key, value] of Object.entries(values)) data.append(key, value);
            for (const photo of photos) data.append('photos', photo);
            return api('inventory/types/' + encodeURIComponent(chosen?.slug || slug) + '/', { method:'PUT', data });
          }} onDone={saved => { setSelected(saved.slug); state.reload(); }} />
        {chosen && <button className="button" type="button" onClick={() => setSelected('')}>Add another room type</button>}
        {types.length > 0 && <>
          <StaffAction title="Add or update physical room" fields={[
            {name:'number',label:'Room number',maxLength:24},
            {name:'room_type',label:'Room type',options:types,value:types[0][0]},
            {name:'active',label:'Status',options:enabled,value:'true'},
          ]} submit={({number,...values}) => api('inventory/rooms/' + encodeURIComponent(number) + '/', {
            method:'PUT',data:{...values,active:values.active==='true'},
          })} onDone={state.reload} />
          <StaffAction title="Set dated nightly rate" fields={[
            {name:'room_type',label:'Room type',options:types,value:types[0][0]},
            {name:'date',label:'Hotel date',type:'date'},
            {name:'amount',label:'Nightly rate (INR)',type:'number',min:0,step:0.01},
          ]} submit={values => api('inventory/rates/',{data:values})} onDone={state.reload} />
        </>}
        {numbers.length > 0 && <StaffAction title="Schedule maintenance" fields={[
          {name:'room',label:'Room',options:numbers,value:numbers[0][0]},
          {name:'start',label:'Start date',type:'date'}, {name:'end',label:'End date (exclusive)',type:'date'},
          {name:'reason',label:'Reason',maxLength:200},
        ]} submit={values => api('maintenance/',{data:values})} onDone={state.reload} />}
      </div>
      <div className="flow-content"><h2>Physical rooms</h2><StaffTable title="Physical rooms" headings={['Room','Type','Status','Housekeeping']}
        rows={data.rooms.map(item => [item.number,item.number,item.room_type__slug,item.active ? 'Active' : 'Inactive',item.housekeeping])} /></div>
      <div className="flow-content"><h2>Dated rates</h2><StaffTable title="Dated rates" headings={['Room type','Date','Amount']}
        rows={data.rates.map(item => [item.room_type+item.date,item.room_type,item.date,money(item.amount)])} /></div>
      <div className="flow-content"><h2>Maintenance</h2><StaffTable title="Maintenance blocks" headings={['Room','Start','End','Reason','Action']}
        rows={data.maintenance.map(block => [block.id,block.room,block.start,block.end,block.reason,
          <StaffAction title="Release block" fields={[]} button="Release" confirm="Release this maintenance block?"
            submit={() => api('maintenance/'+block.id+'/release/',{data:{}})} onDone={state.reload} />])} /></div>
    </>;
  }}</StaffData></>;
}

function Team({ api }) {
  const state = useStaffData(api, 'team/');
  return <><SectionTitle title="Team access" copy="Create a Reception login or assign hotel access to an existing account." />
    <StaffData state={state}>{data => <StaffTable title="Hotel accounts" headings={['Username','Role','Account','Action']}
      rows={data.members.map(member => [member.id,member.username,member.role,member.active ? 'Active' : 'Disabled',
        <StaffAction title="Revoke access" button="Revoke" fields={[]} confirm={'Revoke hotel access for '+member.username+'?'}
          submit={() => api('team/'+member.id+'/',{method:'DELETE'})} onDone={state.reload} />])} />}
    </StaffData>
    <div className="flow-content staff-card-grid"><StaffAction title="Create Reception login" button="Create Reception" resetOnSuccess
      fields={[
        {name:'username',label:'New username',maxLength:150,autoComplete:'off'},
        {name:'email',label:'Email (optional)',type:'email',optional:true},
        {name:'password',label:'Reception password',type:'password',maxLength:128,minLength:8,autoComplete:'new-password'},
      ]} submit={values => api('team/reception/',{data:values})} onDone={state.reload} />
    <StaffAction title="Grant or change access" fields={[
      {name:'username',label:'Django username',maxLength:150},
      {name:'role',label:'Role',value:'reception',options:[['reception','Reception'],['admin','Hotel Admin']]},
    ]} submit={values => api('team/',{data:values})} onDone={state.reload} /></div>
  </>;
}

function Guests({ api }) {
  const state = useStaffData(api, 'guests/');
  const [selected,setSelected] = useState(null);
  return <><SectionTitle title="Guest records" /><StaffData state={state}>{data => {
    const guest = data.guests.find(item => item.id === selected);
    return <><StaffTable title="Guests" headings={['Name','Email','Phone','Action']}
      rows={data.guests.map(item => [item.id,item.name,item.email,item.phone || '—',
        <button type="button" onClick={() => setSelected(item.id)}>Edit {item.name}</button>])} />
      {guest && <div className="flow-content"><StaffAction key={guest.id} title="Update guest record" fields={[
        {name:'name',label:'Name',value:guest.name,maxLength:120},{name:'email',label:'Email',value:guest.email,type:'email'},
        {name:'phone',label:'Phone',value:guest.phone,type:'tel',optional:true,maxLength:32},
      ]} submit={values => api('guests/'+guest.id+'/',{method:'PATCH',data:values})} onDone={state.reload} /></div>}
    </>;
  }}</StaffData></>;
}

function Settings({ api }) {
  const state = useStaffData(api, 'settings/');
  return <><SectionTitle title="Property settings" /><StaffData state={state}>{data => <>
    <p>Timezone {data.timezone} · Currency {data.currency}</p>
    <div className="flow-content"><StaffAction title="Property details" fields={[
      {name:'name',label:'Property name',value:data.name,maxLength:120}, {name:'city',label:'City',value:data.city,maxLength:80},
      {name:'contact_email',label:'Contact email',value:data.contact_email,type:'email',optional:true},
      {name:'contact_phone',label:'Contact phone',value:data.contact_phone,type:'tel',optional:true,maxLength:32},
    ]} submit={values => api('settings/',{method:'PATCH',data:values})} onDone={state.reload} /></div>
  </>}</StaffData><p className="flow-content">BookingHours Channel Manager and PMS integration can be added on request.</p></>;
}

function Audit({ api }) {
  const state = useStaffData(api, 'audit/');
  return <><SectionTitle title="Audit history" /><StaffData state={state}>{data => <StaffTable title="Audit events"
    headings={['Time (IST)','Event','Actor','Reference']}
    rows={data.events.map((event,index) => [index,new Date(event.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}),
      event.action,event.actor_id ?? 'System / guest',event.reference?.slice(0,8) || '—'])} />}</StaffData></>;
}

const pages = {
  '/staff/rates': Inventory, '/staff/team': Team, '/staff/guests': Guests,
  '/staff/settings': Settings, '/staff/audit': Audit,
};

export function ManageHotel({ path, api }) {
  const Page = pages[path];
  return <Page api={api} />;
}
