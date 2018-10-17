<?php

	class WS_Form_API_Form extends WS_Form_API {

 		const FILE_ACCEPTED_MIME_TYPES = 'application/json';

		public function __construct() {

			// Call parent on WS_Form_Form
			parent::__construct();
		}

		// API - GET - ALL
		public function api_get_full($parameters) {

			// User capability check
			if(!WS_Form_Common::can_user('read_form')) { parent::api_access_denied(); }

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Check if this is coming from the admin
			$is_admin = (WS_Form_Common::get_query_var('form_is_admin', 'false', $parameters) == 'true');

			// Get label
			$label = $ws_form_form->db_get_label();

			if($is_admin == 'true') {

				// Describe transaction for history
				$history = array(

					'object'		=>	'form',
					'method'		=>	'get',
					'label'			=>	$label,
					'id'			=>	$ws_form_form->id
				);

			} else {

				$history = false;
			}

			// Send JSON response (By passing form ID, it will get returned in default JSON response)
			parent::api_json_response([], $ws_form_form->id, $history);
		}

		// API - GET - Published
		public function api_get_published($parameters) {

			// Send JSON response (By passing form ID, it will get returned in default JSON response)
			parent::api_json_response([], self::api_get_id($parameters), false, true, true);
		}

		// API - GET - Checksum
		public function api_get_checksum($parameters) {

			// User capability check
			if(!WS_Form_Common::can_user('read_form')) { parent::api_access_denied(); }

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);
			$checksum = $ws_form_form->db_get_checksum();

			// If checksum not yet calculated, calculate it
			if((is_null($checksum)) || ($checksum == '')) {

				$checksum = $ws_form_form->db_checksum();
			}

			// Send JSON response
			parent::api_json_response([], $ws_form_form->id, false, false);
		}

		// API - POST
		public function api_post($parameters) {

			// User capability check
			if(!WS_Form_Common::can_user('create_form')) { parent::api_access_denied(); }

			$api_json_response = [];

			$ws_form_form = new WS_Form_Form();

			// Create form
			$ws_form_form->db_create();

			// Build api_json_response
			$api_json_response = $ws_form_form->db_read();

			// Add default form groups, sections, fields
			$api_json_response['groups'] = [];

			// Update checksum
			$ws_form_form->db_checksum();

			// Send JSON response
			parent::api_json_response($api_json_response, $ws_form_form->id, false);
		}

		// API - POST - Upload - JSON
		public function api_post_upload_json($parameters) {

			// User capability check
			if(!WS_Form_Common::can_user('import_form')) { parent::api_access_denied(); }

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Get files
			if(!isset($_FILES)) { self::api_throw_error(__('No files found', 'ws-form')); }
			if(!isset($_FILES['file'])) { self::api_throw_error(__('No files found', 'ws-form')); }

			// Run through files
			$file = $_FILES['file'];

			// Read file data
			$file_name = $file['name'];
			$file_type = $file['type'];
			$file_tmp_name = $file['tmp_name'];
			$file_error = $file['error'];
			$file_size = $file['size'];

			// Error checking
			if($file_error != 0) { self::api_throw_error(__('File upload error', 'ws-form') . ': ' . $file_error); }
			if($file_size == 0) { self::api_throw_error(__('File empty', 'ws-form')); }

			// Unsupported file types
			$accepted_mime_type_array = explode(',', self::FILE_ACCEPTED_MIME_TYPES);
			if(!in_array($file_type, $accepted_mime_type_array)) { self::api_throw_error(__('Unsupported file type', 'ws-form') . ': ' . $file_type); }

			// Check file format
			$form_json = file_get_contents($file_tmp_name);

			// Check form JSON format
			$form = json_decode($form_json, true);
			if(is_null($form)) { self::api_throw_error(__('JSON corrupt', 'ws-form')); }

			// Checksum test
			$checksum = $form['checksum'];
			unset($form['checksum']);
			$checksum_file = md5(json_encode($form));
			if($checksum != $checksum_file) { self::api_throw_error(__('JSON corrupt (Checksum error)', 'ws-form')); }

			// Check stamps
			if($form['identifier'] != WS_FORM_IDENTIFIER) { self::api_throw_error(__('JSON corrupt (Not a WS Form JSON file)', 'ws-form')); }

			// Delete meta
			$ws_form_meta = New WS_Form_Meta();
			$ws_form_meta->object = 'form';
			$ws_form_meta->parent_id = $ws_form_form->id;
			$ws_form_meta->db_delete_by_object();

			// Delete form groups
			$ws_form_group = New WS_Form_Group();
			$ws_form_group->form_id = $ws_form_form->id;
			$ws_form_group->db_delete_by_form();

			// Build form
			$ws_form_form->db_update_from_object($form, true, true);

			// Fix data - Conditional ID's
			$ws_form_form->db_conditional_repair();

			// Fix data - Action ID's
			$ws_form_form->db_action_repair();

			// Update checksum
			$ws_form_form->db_checksum();

			// Describe transaction for history
			$history = array(

				'object'		=>	'form',
				'method'		=>	WS_Form_Common::get_query_var('history_method', 'post_upload_json'),
				'label'			=>	$ws_form_form->db_get_label(),
				'id'			=>	$ws_form_form->id
			);

			// Send JSON response (By passing form ID, it will get returned in default JSON response)
			parent::api_json_response([], $ws_form_form->id, $history, true);
		}

		// API - POST - Download - JSON
		public function api_post_download_json($parameters) {

			// User capability check
			if(!WS_Form_Common::can_user('export_form')) { parent::api_access_denied(); }

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Get form
			$form = $ws_form_form->db_read(true, true);

			// Convert to object
			$form = json_decode(json_encode($form));

			// Clean form
			unset($form->checksum);
			unset($form->published_checksum);

			// Stamp form data
			$form->identifier = WS_FORM_IDENTIFIER;
			$form->version = WS_FORM_VERSION;
			$form->time = time();
			$form->status = 'draft';
			$form->count_submit = 0;

			// Add checksum
			$form->checksum = md5(json_encode($form));

			// Build filename
			$filename = 'ws-form-' . strtolower($ws_form_form->label) . '.json';

			// HTTP headers
			WS_Form_Common::file_download_headers($filename, 'application/octet-stream');

			// Output JSON
			echo json_encode($form);
			
			exit;
		}

		// API - PUT
		public function api_put($parameters) {

			// User capability check
			if(!WS_Form_Common::can_user('edit_form')) { parent::api_access_denied(); }

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Get form data
			$form = WS_Form_Common::get_query_var('form', false, $parameters);
			if(!$form) { return false; }

			// Put form as array
			$ws_form_form->db_update_from_object($form, false);

			// Describe transaction for history
			$history = array(

				'object'		=>	'form',
				'method'		=>	WS_Form_Common::get_query_var('history_method', 'put'),
				'label'			=>	$ws_form_form->db_get_label(),
				'id'			=>	$ws_form_form->id
			);

			// Update checksum
			$ws_form_form->db_checksum();

			// Send JSON response
			parent::api_json_response([], $ws_form_form->id, isset($form['history_suppress']) ? false : $history);
		}

		// API - PUT - ALL
		public function api_put_full($parameters) {

			// User capability check
			if(!WS_Form_Common::can_user('edit_form')) { parent::api_access_denied(); }

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Get form data
			$form = WS_Form_Common::get_query_var('form', false, $parameters);
			if(!$form) { return false; }

			// Put form as array
			$ws_form_form->db_update_from_object($form);

			// Update checksum
			$ws_form_form->db_checksum();

			// Describe transaction for history
			$history = array(

				'object'		=>	'form',
				'method'		=>	WS_Form_Common::get_query_var('history_method', 'put_full'),
				'label'			=>	$ws_form_form->db_get_label(),
				'id'			=>	$ws_form_form->id
			);

			// Send JSON response
			parent::api_json_response([], $ws_form_form->id, isset($form['history_suppress']) ? false : $history);
		}

		// API - PUT - Publish
		public function api_put_publish($parameters) {

			// User capability check
			if(!WS_Form_Common::can_user('publish_form')) { parent::api_access_denied(); }

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Publish
			$ws_form_form->db_publish();

			// Send JSON response
			parent::api_json_response([], $ws_form_form->id, false, false);
		}

		// API - DELETE
		public function api_delete($parameters) {

			// User capability check
			if(!WS_Form_Common::can_user('delete_form')) { parent::api_access_denied(); }

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Get label (We do this because once its deleted, we can't reference it)
			$label = $ws_form_form->db_get_label();

			// Delete form
			$ws_form_form->db_delete();

			// Describe transaction for history
			$history = array(

				'object'		=>	'form',
				'method'		=>	'delete',
				'label'			=>	$label,
				'id'			=>	$ws_form_form->id
			);

			// Update checksum
			$ws_form_form->db_checksum();

			// Send JSON response
			parent::api_json_response([], $ws_form_form->id, $history, false);
		}

		// Get form ID
		public function api_get_id($parameters) {

			return absint(WS_Form_Common::get_query_var('form_id', 0, $parameters));
		}
	}