<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	class WS_Form_Diagnostic_Submit_Action {

		public static function register($checks, $form, $check_id, $refresh, $context) {

			if(!is_array($checks)) { $checks = array(); }

			$checks[] = array(

				'id' => 'submit_action',
				'group' => 'structure',
				'group_label' => __('Form', 'ws-form'),
				'label' => __('Submit Action', 'ws-form'),
				'callback' => array(__CLASS__, 'run'),
			);

			return $checks;
		}

		public static function run($form, $check, $refresh, $context) {

			$actions = WS_Form_Action::get_form_actions($form, false, 0, false);
			$details = array();
			$valid = false;
			$invalid_row_id = 0;
			$invalid_action_id = '';
			$valid_field_ids = array();
			$form_fields = WS_Form_Common::get_fields_from_form($form, true);

			if(is_array($form_fields)) {

				foreach($form_fields as $form_field) {

					if(is_object($form_field) && !empty($form_field->id)) {

						$valid_field_ids[absint($form_field->id)] = true;
					}
				}
			}

			if(is_array($actions)) {

				foreach($actions as $action) {

					if(!is_array($action) || empty($action['id'])) { continue; }

					if(($action['id'] !== 'message') && ($action['id'] !== 'redirect')) { continue; }

					$row_id = isset($action['row_id']) ? absint($action['row_id']) : 0;
					$meta = (isset($action['meta']) && is_array($action['meta'])) ? $action['meta'] : array();

					if($action['id'] === 'message') {

						$action_label = (isset($action['label']) && (trim((string) $action['label']) !== '')) ? trim((string) $action['label']) : __('Show Message', 'ws-form');
						$message_raw = isset($meta['action_message_message']) ? (string) $meta['action_message_message'] : '';
						$has_message = WS_Form_Diagnostic::has_content($message_raw);

						$details[] = array(

							'label' => __('Action', 'ws-form'),
							'value' => $action_label,
						);

						$details[] = array(

							'label' => __('Message', 'ws-form'),
							'value' => $has_message ? __('Content found', 'ws-form') : __('Not set', 'ws-form'),
						);

						if($has_message) {

							$valid = true;

						} elseif($invalid_row_id === 0) {

							$invalid_row_id = $row_id;
							$invalid_action_id = 'message';
						}

					} else {

						$action_label = (isset($action['label']) && (trim((string) $action['label']) !== '')) ? trim((string) $action['label']) : __('Redirect', 'ws-form');
						$redirect_type = isset($meta['action_redirect_type']) ? $meta['action_redirect_type'] : '';
						$redirect_ok = false;

						$details[] = array(

							'label' => __('Action', 'ws-form'),
							'value' => $action_label,
						);

						if($redirect_type === 'page') {

							$page_id = isset($meta['action_redirect_page']) ? absint($meta['action_redirect_page']) : 0;

							if($page_id > 0) {

								$page_title = trim(wp_strip_all_tags((string) get_the_title($page_id)));
								$redirect_target = (string) get_permalink($page_id);
								$redirect_ok = ($redirect_target !== '');

								$details[] = array(

									'label' => __('Page', 'ws-form'),
									'value' => ($page_title !== '')
										/* translators: %1$s: page title, %2$u: page ID */
										? sprintf(__('%1$s (ID: %2$u)', 'ws-form'), $page_title, $page_id)
										/* translators: %s: ID */
										: sprintf(__('ID: %s', 'ws-form'), $page_id),
								);

								$details[] = array(

									'label' => __('URL', 'ws-form'),
									'value' => $redirect_ok ? $redirect_target : __('Not found', 'ws-form'),
								);

							} else {

								$details[] = array(

									'label' => __('Page', 'ws-form'),
									'value' => __('Not set', 'ws-form'),
								);
							}

						} elseif($redirect_type === 'post_id') {

							$post_id_raw = isset($meta['action_redirect_post_id']) ? trim((string) $meta['action_redirect_post_id']) : '';
							$post_id_parsed = ($post_id_raw !== '') ? trim(WS_Form_Common::parse_variables_process($post_id_raw, $form, false, 'text/plain')) : '';

							if(ctype_digit($post_id_parsed) && (absint($post_id_parsed) > 0)) {

								$post_id = absint($post_id_parsed);
								$post_title = trim(wp_strip_all_tags((string) get_the_title($post_id)));
								$redirect_target = (string) get_permalink($post_id);
								$redirect_ok = ($redirect_target !== '');

								$details[] = array(

									'label' => __('Post', 'ws-form'),
									'value' => ($post_title !== '')
										/* translators: %1$s: post title, %2$u: post ID */
										? sprintf(__('%1$s (ID: %2$u)', 'ws-form'), $post_title, $post_id)
										/* translators: %s: ID */
										: sprintf(__('ID: %s', 'ws-form'), $post_id),
								);

								$details[] = array(

									'label' => __('URL', 'ws-form'),
									'value' => $redirect_ok ? $redirect_target : __('Not found', 'ws-form'),
								);

							} elseif(($post_id_raw !== '') && preg_match('/#[a-z0-9_]+/i', $post_id_raw)) {

								$fields_ok = true;

								if(preg_match_all('/#field\(\s*(\d+)/i', $post_id_raw, $field_matches)) {

									foreach($field_matches[1] as $ref_id) {

										if(!isset($valid_field_ids[absint($ref_id)])) {

											$fields_ok = false;
											break;
										}
									}
								}

								$redirect_ok = $fields_ok;

								$details[] = array(

									'label' => __('Post ID', 'ws-form'),
									'value' => $post_id_raw,
								);

							} else {

								$details[] = array(

									'label' => __('Post ID', 'ws-form'),
									'value' => ($post_id_raw !== '') ? $post_id_raw : __('Not set', 'ws-form'),
								);
							}

						} else {

							$redirect_target = isset($meta['action_redirect_url']) ? trim((string) $meta['action_redirect_url']) : '';
							$redirect_ok = ($redirect_target !== '');

							$details[] = array(

								'label' => __('URL', 'ws-form'),
								'value' => $redirect_ok ? $redirect_target : __('Not set', 'ws-form'),
							);
						}

						if($redirect_ok) {

							$valid = true;

						} elseif($invalid_row_id === 0) {

							$invalid_row_id = $row_id;
							$invalid_action_id = 'redirect';
						}
					}
				}
			}

			if($valid) {

				return array(

					'status' => 'pass',
					'message' => __('A Show Message or Redirect action is enabled.', 'ws-form'),
					'details' => $details,
				);
			}

			if(count($details) > 0) {

				return array(

					'status' => 'error',
					'message' => __('The submit action is missing required settings.', 'ws-form'),
					'details' => $details,
					'fix' => array(

						'type' => 'open_action',
						'row_id' => $invalid_row_id,
						'label' => ($invalid_action_id === 'redirect') ? __('Edit Redirect', 'ws-form') : __('Edit Show Message', 'ws-form'),
					),
				);
			}

			return array(

				'status' => 'error',
				'message' => __('No Show Message or Redirect action is enabled.', 'ws-form'),
				'fix' => array(

					'type' => 'add_action',
					'action_id' => 'message',
					'label' => __('Add Show Message', 'ws-form'),
				),
			);
		}
	}

	add_filter('wsf_form_diagnostics', array('WS_Form_Diagnostic_Submit_Action', 'register'), 10, 5);
