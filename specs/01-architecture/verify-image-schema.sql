-- 仅在隔离空库应用 0001_initial.sql 后执行。任一预期失败未触发即报错。
BEGIN;
DO $test$
DECLARE
    w uuid:=gen_random_uuid(); other_w uuid:=gen_random_uuid(); u uuid:=gen_random_uuid();
    t uuid:=gen_random_uuid(); task2 uuid:=gen_random_uuid(); g uuid; s uuid; v uuid;
    candidate uuid; trial uuid:=gen_random_uuid(); rest uuid:=gen_random_uuid();
    file_id uuid:=gen_random_uuid(); pic uuid:=gen_random_uuid(); tmp uuid:=gen_random_uuid();
    output_id uuid; material uuid:=gen_random_uuid(); rev uuid:=gen_random_uuid();
    face uuid:=gen_random_uuid(); job uuid:=gen_random_uuid(); album uuid:=gen_random_uuid();
    first_item uuid:=gen_random_uuid(); k integer; n integer;
BEGIN
    INSERT INTO users(id,email,password_hash) VALUES (u,'test@example.invalid','stub');
    INSERT INTO workspaces(id,name) VALUES (w,'A'),(other_w,'B');
    INSERT INTO workspace_members(workspace_id,user_id,role) VALUES (w,u,'owner'),(other_w,u,'editor');
    INSERT INTO image_tasks(workspace_id,id,created_by,source,source_ref,title,people,group_count,shots_per_group)
      VALUES (w,t,u,'ai','fixture-18','三组六张',1,3,6),(w,task2,u,'manual',NULL,'临时参考',1,1,1);
    INSERT INTO image_blobs(workspace_id,id,sha256,byte_size,mime_type,width,height,object_key)
      VALUES (w,file_id,repeat('a',64),100,'image/png',300,400,'fixture');
    INSERT INTO image_assets(workspace_id,id,blob_id,created_by,origin,temporary_task_id)
      VALUES (w,pic,file_id,u,'import',NULL),(w,tmp,file_id,u,'upload',task2);
    BEGIN
        INSERT INTO image_assets(workspace_id,id,blob_id,created_by,origin)
          VALUES (other_w,gen_random_uuid(),file_id,u,'upload');
        RAISE EXCEPTION 'cross-workspace blob';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;

    INSERT INTO image_materials(workspace_id,id,kind,number,name,created_by)
      VALUES (w,material,'person',1,'雪宁',u),(w,gen_random_uuid(),'pose',1,'望雪',u);
    BEGIN
        INSERT INTO image_materials(workspace_id,id,kind,number,name,created_by)
          VALUES (w,gen_random_uuid(),'person',1,'重号',u);
        RAISE EXCEPTION 'duplicate person number';
    EXCEPTION WHEN unique_violation THEN NULL; END;
    INSERT INTO material_revisions(workspace_id,id,material_id,kind,revision,name_snapshot,created_by)
      VALUES (w,rev,material,'person',1,'雪宁',u);
    UPDATE image_materials SET current_revision_id=rev WHERE workspace_id=w AND id=material;
    INSERT INTO material_views(workspace_id,id,revision_id,kind,slot_no,label,asset_id,is_primary)
      VALUES (w,face,rev,'person',6,'正脸',pic,true);
    BEGIN
        INSERT INTO material_views(workspace_id,id,revision_id,kind,slot_no,label,asset_id)
          VALUES (w,gen_random_uuid(),rev,'person',33,'越界',pic);
        RAISE EXCEPTION 'slot 33';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO material_views(workspace_id,id,revision_id,kind,slot_no,label,asset_id)
          VALUES (w,gen_random_uuid(),rev,'person',7,'临时',tmp);
        RAISE EXCEPTION 'temporary material';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    INSERT INTO image_runs(workspace_id,id,task_id,requested_by,operation,idempotency_key,request_hash,draft_revision,plan,currency)
      VALUES (w,trial,t,u,'trial','trial',repeat('1',64),1,'{}','CNY'),
             (w,rest,t,u,'continue','rest',repeat('2',64),1,'{}','CNY');
    BEGIN
        INSERT INTO image_runs(workspace_id,id,task_id,requested_by,operation,idempotency_key,request_hash,draft_revision,plan,currency)
          VALUES (w,gen_random_uuid(),t,u,'trial','trial',repeat('1',64),1,'{}','CNY');
        RAISE EXCEPTION 'duplicate request';
    EXCEPTION WHEN unique_violation THEN NULL; END;

    FOR k IN 1..3 LOOP
        g:=gen_random_uuid();
        INSERT INTO image_groups(workspace_id,id,task_id,group_no,title) VALUES (w,g,t,k,'组'||k);
        FOR n IN 1..6 LOOP
            s:=gen_random_uuid(); v:=gen_random_uuid(); output_id:=gen_random_uuid();
            INSERT INTO image_shots(workspace_id,id,task_id,group_id,shot_no) VALUES (w,s,t,g,n);
            INSERT INTO shot_versions(workspace_id,id,task_id,group_id,shot_id,run_id,version_no,
                origin,input_hash,prompt_revision,auto_prompt,final_prompt,provider,model)
              VALUES (w,v,t,g,s,CASE WHEN k=2 AND n=4 THEN trial ELSE rest END,1,'generation',
                      repeat('a',64),'photo-v1','窗前','窗前侧光','fixture','fixture');
            INSERT INTO version_bindings(workspace_id,task_id,version_id,actor_slot,kind,mode,revision_id,continuity_key)
              VALUES (w,t,v,1,'person','library',rev,material),
                     (w,t,v,1,'wear','random',NULL,g),(w,t,v,1,'pose','random',NULL,s);
            INSERT INTO version_inputs(workspace_id,task_id,version_id,position,actor_slot,purpose,asset_id,view_id)
              VALUES (w,t,v,1,1,'person',pic,face);
            INSERT INTO image_assets(workspace_id,id,blob_id,created_by,origin) VALUES (w,output_id,file_id,u,'generation');
            UPDATE shot_versions SET state='succeeded',output_asset_id=output_id,finished_at=now() WHERE workspace_id=w AND id=v;
            UPDATE image_shots SET target_id=v,selected_id=v WHERE workspace_id=w AND id=s;
            IF k=2 AND n=4 THEN candidate:=v; END IF;
        END LOOP;
    END LOOP;
    IF (SELECT count(*) FROM shot_versions WHERE workspace_id=w AND run_id=trial)<>1 OR
       (SELECT count(*) FROM shot_versions WHERE workspace_id=w AND run_id=rest)<>17
    THEN RAISE EXCEPTION 'expected 1 + 17'; END IF;
    BEGIN
        INSERT INTO image_groups(workspace_id,id,task_id,group_no,title) VALUES (w,gen_random_uuid(),t,4,'多余组');
        RAISE EXCEPTION 'unexpected fourth group';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO image_shots(workspace_id,id,task_id,group_id,shot_no) VALUES (w,gen_random_uuid(),t,g,7);
        RAISE EXCEPTION 'unexpected seventh shot';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        UPDATE image_tasks SET shots_per_group=5 WHERE workspace_id=w AND id=t;
        RAISE EXCEPTION 'resized submitted task';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO version_bindings(workspace_id,task_id,version_id,actor_slot,kind,mode,continuity_key)
          VALUES (w,t,candidate,2,'person','random',gen_random_uuid());
        RAISE EXCEPTION 'unexpected second actor';
    EXCEPTION WHEN check_violation THEN NULL; END;

    INSERT INTO studio_jobs(workspace_id,id,run_id,version_id) VALUES (w,job,trial,candidate);
    INSERT INTO model_attempts(workspace_id,id,job_id,attempt_no,provider_request_key,status,reserved_minor)
      VALUES (w,gen_random_uuid(),job,1,'try-1','unknown',0);
    BEGIN
        INSERT INTO model_attempts(workspace_id,id,job_id,attempt_no,provider_request_key,status,reserved_minor)
          VALUES (w,gen_random_uuid(),job,2,'try-2','submitted',0);
        RAISE EXCEPTION 'unresolved charge bypass';
    EXCEPTION WHEN unique_violation THEN NULL; END;
    UPDATE model_attempts SET status='succeeded',charged_minor=0,finished_at=now() WHERE workspace_id=w AND job_id=job;
    UPDATE studio_jobs SET status='succeeded' WHERE workspace_id=w AND id=job;
    INSERT INTO review_comments(workspace_id,id,version_id,user_id,body) VALUES (w,gen_random_uuid(),candidate,u,'保留侧光');
    BEGIN
        UPDATE shot_versions SET final_prompt='覆盖' WHERE workspace_id=w AND id=candidate;
        RAISE EXCEPTION 'rewrote completed prompt';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO version_inputs(workspace_id,task_id,version_id,position,actor_slot,purpose,asset_id)
          VALUES (w,t,candidate,2,0,'light',tmp);
        RAISE EXCEPTION 'temporary reference from another task';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO version_inputs(workspace_id,task_id,version_id,position,actor_slot,purpose,asset_id,view_id)
          VALUES (w,t,candidate,2,1,'pose',pic,face);
        RAISE EXCEPTION 'person used as pose';
    EXCEPTION WHEN check_violation THEN NULL; END;
    SELECT group_id INTO g FROM shot_versions WHERE workspace_id=w AND id=candidate;
    SET CONSTRAINTS ALL IMMEDIATE;
    SET CONSTRAINTS ALL DEFERRED;
    BEGIN
        INSERT INTO gallery_albums(workspace_id,id,source,source_group_id,title,album_scope,album_no,cover_item_id,created_by)
          VALUES (w,album,'generated',g,'待审','scope',1,first_item,u);
        RAISE EXCEPTION 'premature gallery album';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE image_groups SET review_state='approved',reviewed_by=u,reviewed_at=now() WHERE workspace_id=w AND id=g;
        SET CONSTRAINTS ALL IMMEDIATE;
        RAISE EXCEPTION 'approval without outputs';
    EXCEPTION WHEN check_violation THEN NULL; END;
    UPDATE image_groups SET review_state='cancelled',reviewed_by=u,reviewed_at=now() WHERE workspace_id=w AND id=g;
    UPDATE image_groups SET review_state='pending',reviewed_by=NULL,reviewed_at=NULL WHERE workspace_id=w AND id=g;
    UPDATE image_groups SET review_state='approved',reviewed_by=u,reviewed_at=now() WHERE workspace_id=w AND id=g;
    INSERT INTO gallery_albums(workspace_id,id,source,source_group_id,title,album_scope,album_no,cover_item_id,created_by)
      VALUES (w,album,'generated',g,'雪景','scope',1,first_item,u);
    INSERT INTO gallery_items(workspace_id,id,album_id,source,source_group_id,version_id,asset_id,position)
      SELECT w,CASE WHEN sh.shot_no=1 THEN first_item ELSE gen_random_uuid() END,album,'generated',g,
              sv.id,sv.output_asset_id,sh.shot_no
      FROM image_shots sh JOIN shot_versions sv ON (sv.workspace_id,sv.id)=(sh.workspace_id,sh.selected_id)
      WHERE sh.workspace_id=w AND sh.group_id=g;
    BEGIN
        DELETE FROM gallery_items WHERE workspace_id=w AND album_id=album AND position=6;
        SET CONSTRAINTS ALL IMMEDIATE;
        RAISE EXCEPTION 'accepted 5 of 6';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        UPDATE image_assets SET origin='mock' WHERE workspace_id=w
          AND id=(SELECT output_asset_id FROM shot_versions WHERE workspace_id=w AND id=candidate);
        SET CONSTRAINTS ALL IMMEDIATE;
        RAISE EXCEPTION 'accepted mock output';
    EXCEPTION WHEN check_violation THEN NULL; END;
    INSERT INTO image_events(workspace_id,seq,task_id,event_type) VALUES (w,1,t,'group.approved');
    SET CONSTRAINTS ALL IMMEDIATE;
    BEGIN
        UPDATE image_shots SET target_id=NULL WHERE workspace_id=w AND selected_id=candidate;
        RAISE EXCEPTION 'changed accepted version';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO gallery_albums(workspace_id,id,source,source_group_id,title,album_scope,album_no,cover_item_id,created_by)
          VALUES (w,gen_random_uuid(),'generated',g,'重复入库','scope',2,first_item,u);
        RAISE EXCEPTION 'duplicate gallery album';
    EXCEPTION WHEN unique_violation THEN NULL; END;
    SET CONSTRAINTS ALL DEFERRED;
    album:=gen_random_uuid(); first_item:=gen_random_uuid();
    INSERT INTO gallery_albums(workspace_id,id,source,title,album_scope,album_no,cover_item_id,created_by)
      VALUES (w,album,'import','导入','reference',1,first_item,u);
    BEGIN
        INSERT INTO gallery_items(workspace_id,id,album_id,source,asset_id,position)
          VALUES (w,first_item,album,'import',output_id,1);
        RAISE EXCEPTION 'generation passed as import';
    EXCEPTION WHEN check_violation THEN NULL; END;
    INSERT INTO gallery_items(workspace_id,id,album_id,source,asset_id,position) VALUES (w,first_item,album,'import',pic,1);
    INSERT INTO imported_bindings(workspace_id,item_id,actor_slot,kind,revision_id) VALUES (w,first_item,1,'person',rev);
    SET CONSTRAINTS ALL IMMEDIATE;
    IF (SELECT count(*) FROM gallery_items WHERE workspace_id=w)<>7 THEN RAISE EXCEPTION 'expected 6 + 1'; END IF;
END
$test$;
ROLLBACK;
