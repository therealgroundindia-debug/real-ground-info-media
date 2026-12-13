update public.categories
set name_te = case slug
  when 'cinema' then 'సినిమా, వినోదం'
  when 'crime-law' then 'నేరాలు, చట్టం'
  when 'opinion' then 'అభిప్రాయాలు'
  when 'national' then 'జాతీయ వార్తలు'
  when 'international' then 'అంతర్జాతీయ వార్తలు'
end
where slug in ('cinema', 'crime-law', 'opinion', 'national', 'international');
