<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	class WS_Form_API_Form extends WS_Form_API {

		public function __construct() {

			// Call parent on WS_Form_Form
			parent::__construct();
		}

		// API - GET - ALL
		public function api_get_full($parameters) {

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Check if form_parse should be called
			$form_parse = (WS_Form_Common::get_query_var_nonce('wsf_fp', 'false', $parameters) == 'true');

			try {

				// Get label
				$label = $ws_form_form->db_get_label();

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			// Check if this is coming from the admin
			if(WS_Form_Common::get_query_var_nonce('wsf_fia', 'false', $parameters) == 'true') {

				// Describe transaction for undo history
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
			parent::api_json_response([], $ws_form_form->id, $history, true, false, $form_parse, true);
		}

		// API - GET - Published
		public function api_get_published($parameters) {

			// Send JSON response (By passing form ID, it will get returned in default JSON response)
			parent::api_json_response([], self::api_get_id($parameters), false, true, true, false, true);
		}

		// API - POST
		public function api_post($parameters) {

			// User capability check
			WS_Form_Common::user_must('create_form');

			$api_json_response = [];

			$ws_form_form = new WS_Form_Form();

			try {

				// Create form
				$ws_form_form->db_create();

				// Build api_json_response
				$api_json_response = $ws_form_form->db_read();

				// Add default form groups, sections, fields
				$api_json_response->groups = [];

				// Update checksum
				$ws_form_form->db_checksum();

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			// Send JSON response
			parent::api_json_response($api_json_response, $ws_form_form->id, false);
		}

		// API - POST - Upload - JSON
		public function api_post_upload_json($parameters) {

			$form_id = self::api_get_id($parameters);

			$ws_form_form = new WS_Form_Form();
			$form_created = false;

			try {

				// Validate the file before creating a form
				$form_object = WS_Form_Common::get_object_from_post_file('form');

				if($form_id == 0) {

					$ws_form_form->db_create();
					$form_created = true;

				} else {

					$ws_form_form->id = $form_id;
				}

				// Reset form
				$ws_form_form->db_import_reset();

				// Build form
				$ws_form_form->db_update_from_object($form_object, true, true);

				// Fix data - Action IDs
				$ws_form_form->db_action_repair();

				// Fix data - Meta IDs
				$ws_form_form->db_meta_repair();

				// Update checksum
				$ws_form_form->db_checksum();

				// Resolve styles (Fixes older imports that don't have the style_id meta key set)
				$ws_form_form->db_style_resolve();

				// Describe transaction for history
				$history = ($form_id > 0) ? array(

					'object'		=>	'form',
					'method'		=>	WS_Form_Common::get_query_var_nonce('history_method', 'post_upload_json'),
					'label'			=>	$ws_form_form->db_get_label(),
					'id'			=>	$ws_form_form->id
				) : false;

			} catch (Exception $e) {

				// Drop a form created for this import
				if($form_created) {

					try {

						$ws_form_form->db_delete(true);

					} catch (Exception $delete_exception) {}
				}

				parent::api_throw_error($e->getMessage());
			}

			// Send JSON response (By passing form ID, it will get returned in default JSON response)
			parent::api_json_response(array('id' => $ws_form_form->id), $form_id, $history, true);
		}

		// API - POST - Download - JSON
		public function api_post_download_json($parameters) {

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			try {

				$ws_form_form->db_download_json();

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}
		}

		// API - PUT
		public function api_put($parameters) {

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Get form data
			$form_object = WS_Form_Common::get_query_var_nonce('form', false, $parameters);
			if(!$form_object) { return false; }

			try {

				// Put form as object
				$ws_form_form->db_update_from_object($form_object, false);

				// Describe transaction for history
				$history = array(

					'object'		=>	'form',
					'method'		=>	WS_Form_Common::get_query_var_nonce('history_method', 'put'),
					'label'			=>	$ws_form_form->db_get_label(),
					'id'			=>	$ws_form_form->id
				);

				// Update checksum
				$ws_form_form->db_checksum();

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			// Send JSON response
			parent::api_json_response([], $ws_form_form->id, isset($form_object->history_suppress) ? false : $history);
		}

		// API - PUT - ALL
		public function api_put_full($parameters) {

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			// Get form data
			$form_object = WS_Form_Common::get_query_var_nonce('form', false, $parameters);
			if(!$form_object) { return false; }

			try {

				// Put form as object
				// 4th 'true' attribute ensures existing meta data is replaced otherwise old meta data such as breakpoints may remain
				$ws_form_form->db_update_from_object($form_object, true, false, true);

				// Update checksum
				$ws_form_form->db_checksum();

				// Describe transaction for history
				$history = array(

					'object'		=>	'form',
					'method'		=>	WS_Form_Common::get_query_var_nonce('history_method', 'put_full'),
					'label'			=>	$ws_form_form->db_get_label(),
					'id'			=>	$ws_form_form->id
				);

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			// Send JSON response
			parent::api_json_response([], $ws_form_form->id, isset($form_object->history_suppress) ? false : $history);
		}

		// API - PUT - Publish
		public function api_put_publish($parameters) {

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			try {

				// Publish
				$ws_form_form->db_publish();

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			// Send JSON response
			parent::api_json_response([], $ws_form_form->id, false, false);
		}

		// API - PUT - Draft
		public function api_put_draft($parameters) {

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			try {

				// Draft
				$ws_form_form->db_draft();

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			// Send JSON response
			parent::api_json_response([], false, false, false);
		}

		// API - PUT - Lock
		public function api_put_lock($parameters) {

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			try {

				$ws_form_form->db_set_locked(true);

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			parent::api_json_response(array('locked' => 1), $ws_form_form->id, false, false);
		}

		// API - PUT - Unlock
		public function api_put_unlock($parameters) {

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			try {

				$ws_form_form->db_set_locked(false);

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			parent::api_json_response(array('locked' => 0), $ws_form_form->id, false, false);
		}

		// API - PUT - Rollback to publish state
		public function api_put_rollback($parameters) {

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			try {

				// Rollback draft to published state
				$ws_form_form->db_rollback_publish();

				// Describe transaction for history
				$history = array(

					'object'		=>	'form',
					'method'		=>	'put_rollback',
					'label'			=>	$ws_form_form->db_get_label(),
					'id'			=>	$ws_form_form->id
				);

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			// Send JSON response (full form + history entry)
			parent::api_json_response([], $ws_form_form->id, $history);
		}

		// API - DELETE
		public function api_delete($parameters) {

			// User capability check
			WS_Form_Common::user_must('delete_form');

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			try {

				// Get label (We do this because once its deleted, we can't reference it)
				$label = $ws_form_form->db_get_label();

				// Delete form
				$ws_form_form->db_delete();

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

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

		// API - GET - Locations
		public function api_get_locations($parameters) {

			// Get locations
			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = self::api_get_id($parameters);

			try {

				$return_array = $ws_form_form->db_get_locations();

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			return $return_array;
		}

		// API - GET - SVG - Draft
		public function api_get_svg_draft($parameters) {

			self::api_get_svg($parameters, false);
		}

		// API - GET - SVG - Published
		public function api_get_svg_published($parameters) {

			self::api_get_svg($parameters, true);
		}

		// API - GET - SVG
		public function api_get_svg($parameters, $published) {

			// Content type
			header('Content-type: text/html');

			// Get form ID
			$form_id = absint(self::api_get_id($parameters));
			if($form_id == 0) { exit; }

			// Return SVG
			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = $form_id;
			WS_Form_Common::echo_esc_svg($ws_form_form->get_svg($published));
			exit;
		}

		// Get form ID
		public function api_get_id($parameters) {

			return absint(WS_Form_Common::get_query_var_nonce('form_id', 0, $parameters));
		}

		// API - POST - Assign forms to a folder
		public function api_folder_assign($parameters) {

			$form_ids = WS_Form_Common::get_query_var_nonce('form_ids', '', $parameters);
			$folder_id = absint(WS_Form_Common::get_query_var_nonce('folder_id', 0, $parameters));

			if(is_string($form_ids)) { $form_ids = explode(',', $form_ids); }
			if(!is_array($form_ids)) { $form_ids = array($form_ids); }

			try {

				$ws_form_form_folder = new WS_Form_Form_Folder();
				$ws_form_form_folder->db_assign($form_ids, $folder_id);

			} catch (Exception $e) {

				parent::api_throw_error($ws_form_form_folder->message($e->getMessage()));
			}

			parent::api_json_response(array('folder_id' => $folder_id), false, false, false);
		}

		// API - POST - Move a folder
		public function api_folder_move($parameters) {

			$id = absint(WS_Form_Common::get_query_var_nonce('id', 0, $parameters));
			$parent_id = absint(WS_Form_Common::get_query_var_nonce('parent_id', 0, $parameters));
			$next_sibling_id = absint(WS_Form_Common::get_query_var_nonce('next_sibling_id', 0, $parameters));

			try {

				$ws_form_form_folder = new WS_Form_Form_Folder();
				$result = $ws_form_form_folder->db_move($id, $parent_id, $next_sibling_id);

			} catch (Exception $e) {

				parent::api_throw_error($ws_form_form_folder->message($e->getMessage()));
			}

			parent::api_json_response(array(

				'id' => $result['id'],
				'parent_id' => $result['parent_id'],
				'next_sibling_id' => $result['next_sibling_id']

			), false, false, false);
		}

		// API - POST - Form diagnostics
		public function api_post_diagnostics($parameters) {

			WS_Form_Common::user_must('read_form');

			$form_id = self::api_get_id($parameters);
			$check_id = WS_Form_Common::get_query_var_nonce('check_id', '', $parameters);
			$refresh = WS_Form_Common::get_query_var_nonce('refresh', '', $parameters);

			if(!is_string($check_id)) { $check_id = ''; }

			try {

				$result = WS_Form_Diagnostic::run($form_id, $check_id, !empty($refresh));

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			parent::api_json_response($result, 0, false, false);
		}

		// API - POST - Apply a diagnostic fix
		public function api_post_diagnostics_fix($parameters) {

			WS_Form_Common::user_must('edit_form');

			$form_id = self::api_get_id($parameters);
			$check_id = WS_Form_Common::get_query_var_nonce('check_id', '', $parameters);
			$fix = WS_Form_Common::get_query_var_nonce('fix', array(), $parameters);

			if(is_object($fix)) { $fix = (array) $fix; }
			if(!is_string($check_id)) { $check_id = ''; }
			if(!is_array($fix)) { $fix = array(); }

			try {

				$result = WS_Form_Diagnostic::fix($form_id, $check_id, $fix);

			} catch (Exception $e) {

				parent::api_throw_error($e->getMessage());
			}

			parent::api_json_response($result, 0, false, false);
		}
	}